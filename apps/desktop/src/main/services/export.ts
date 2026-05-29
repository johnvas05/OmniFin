import { dialog, BrowserWindow, app } from 'electron'
import * as fs   from 'fs/promises'
import * as path from 'path'
import * as crypto from 'crypto'
import { db } from '../database'
import { exportHistory } from '../../shared/schema/exportHistory'
import type { ExportOptions, ExportResult } from '../../shared/ipc'
import type { ExportHistoryRecord } from '../../shared/schema'
import type { AuthService }      from './auth'
import type { BankingService }   from './banking'
import type { PortfolioService } from './portfolio'
import type { AssetService }     from './assets'
import type { GoalsService }     from './goals'
import type { Goal, Portfolio, NonLiquidAsset, BankAccount } from '../../shared/schema'

// File too large threshold: 5 MB
const SIZE_LIMIT_BYTES = 5 * 1024 * 1024

export interface ExportService {
  generate(options: ExportOptions): Promise<ExportResult>
  listHistory(): Promise<ExportHistoryRecord[]>
}

export class ReportExportService implements ExportService {
  constructor(
    private auth:      AuthService,
    private banking:   BankingService,
    private portfolio: PortfolioService,
    private assets:    AssetService,
    private goals:     GoalsService,
  ) {}

  // ── Public API ───────────────────────────────────────────────────────────────

  async generate(options: ExportOptions): Promise<ExportResult> {
    const ext  = options.format === 'pdf' ? 'pdf' : 'csv'
    const date = new Date().toISOString().slice(0, 10)
    const defaultPath = path.join(
      app.getPath('downloads'),
      `omnifin-report-${date}.${ext}`
    )

    const { filePath, canceled } = await dialog.showSaveDialog({
      title:       'Save Financial Report',
      defaultPath,
      filters: options.format === 'pdf'
        ? [{ name: 'PDF Files', extensions: ['pdf'] }]
        : [{ name: 'CSV Files', extensions: ['csv'] }],
    })

    if (canceled || !filePath) return { path: '', cancelled: true }

    // ── Fetch data, tolerating partial failures ────────────────────────────────
    const warnings: string[] = []

    const allAccounts = await this.safeFetch(
      () => this.banking.getAccounts(),
      'Bank accounts',
      warnings
    ) ?? []

    // Filter by selected account IDs if provided
    const accounts = options.accountIds.length > 0
      ? allAccounts.filter((a) => options.accountIds.includes(a.id))
      : allAccounts

    const portfolios = await this.safeDataFetch(
      options, 'portfolio',
      () => this.portfolio.list(),
      'Investment portfolios',
      warnings
    ) ?? []

    const nonLiquid = await this.safeDataFetch(
      options, 'assets',
      () => this.assets.list(),
      'Non-liquid assets',
      warnings
    ) ?? []

    const goalList = await this.safeDataFetch(
      options, 'goals',
      () => this.goals.list(),
      'Financial goals',
      warnings
    ) ?? []

    let portfolioAssets: { portfolio: string; assets: import('../../shared/schema').Asset[] }[] = []
    if (portfolios.length > 0) {
      portfolioAssets = (await Promise.all(
        portfolios.map(async (p) => {
          const a = await this.safeFetch(() => this.portfolio.getAssets(p.id), `Portfolio ${p.name}`, warnings) ?? []
          return { portfolio: p.name, assets: a }
        })
      ))
    }

    let result: ExportResult

    if (options.format === 'csv') {
      result = await this.writeCSV(options, filePath, date, accounts, portfolios, portfolioAssets, nonLiquid, goalList, warnings)
    } else {
      result = await this.writePDF(options, filePath, accounts, portfolios, portfolioAssets, nonLiquid, goalList, warnings)
    }

    // ── Save history ──────────────────────────────────────────────────────────
    if (!result.cancelled) {
      const userId = this.auth.getCurrentUserId() ?? ''
      await db.insert(exportHistory).values({
        userId,
        format:   options.format,
        preset:   options.preset,
        sections: JSON.stringify(options.sections),
        period:   options.period,
        filePath: result.splitPaths ? result.splitPaths.join('|') : result.path,
        checksum: result.checksum ?? null,
        warnings: warnings.length > 0 ? JSON.stringify(warnings) : null,
      })
    }

    return result
  }

  async listHistory(): Promise<ExportHistoryRecord[]> {
    const userId = this.auth.getCurrentUserId() ?? ''
    const rows = await db
      .select()
      .from(exportHistory)
      .orderBy(exportHistory.createdAt)
    return rows.filter((r) => r.userId === userId).reverse()
  }

  // ── Helpers ──────────────────────────────────────────────────────────────────

  private async safeFetch<T>(
    fn: () => Promise<T>,
    label: string,
    warnings: string[],
  ): Promise<T | null> {
    try { return await fn() }
    catch { warnings.push(`${label} could not be fetched — export continued with available data`); return null }
  }

  private async safeDataFetch<T>(
    options: ExportOptions,
    section: string,
    fn: () => Promise<T>,
    label: string,
    warnings: string[],
  ): Promise<T | null> {
    const all = options.sections.length === 0
    if (!all && !options.sections.includes(section as never)) return null
    return this.safeDataFetch2(fn, label, warnings)
  }

  private async safeDataFetch2<T>(fn: () => Promise<T>, label: string, warnings: string[]): Promise<T | null> {
    return this.safeFetch(fn, label, warnings)
  }

  private sha256(content: Buffer | string): string {
    return crypto.createHash('sha256').update(content).digest('hex')
  }

  // ── CSV ──────────────────────────────────────────────────────────────────────

  private async writeCSV(
    options: ExportOptions,
    filePath: string,
    date: string,
    accounts: BankAccount[],
    portfolios: Portfolio[],
    portfolioAssets: { portfolio: string; assets: import('../../shared/schema').Asset[] }[],
    nonLiquid: NonLiquidAsset[],
    goalList: Goal[],
    warnings: string[],
  ): Promise<ExportResult> {
    const csv = this.buildCSV(options, accounts, portfolios, portfolioAssets, nonLiquid, goalList)
    const buf = Buffer.from(csv, 'utf-8')

    // ── File too large: split per section into separate files ─────────────────
    if (buf.byteLength > SIZE_LIMIT_BYTES) {
      warnings.push(`Report exceeded 5 MB — split into separate files per section`)
      const splitPaths: string[] = []
      const base = filePath.replace(/\.csv$/, '')
      const sections = options.sections.length > 0 ? options.sections : ['transactions', 'portfolio', 'assets', 'goals']

      for (const section of sections) {
        const sectionCSV = this.buildCSV({ ...options, sections: [section as never] }, accounts, portfolios, portfolioAssets, nonLiquid, goalList)
        const sectionPath = `${base}-${section}-${date}.csv`
        const sectionBuf  = Buffer.from(sectionCSV, 'utf-8')
        // Append checksum row
        const hash    = this.sha256(sectionBuf)
        const withHash = sectionCSV + `\n\nSHA-256 Checksum,${hash}`
        await fs.writeFile(sectionPath, withHash, 'utf-8')
        splitPaths.push(sectionPath)
      }

      return { path: splitPaths[0] ?? filePath, splitPaths, warnings }
    }

    // ── Normal path ───────────────────────────────────────────────────────────
    const checksum = this.sha256(buf)
    const withHash = csv + `\n\nSHA-256 Checksum,${checksum}\nVerify this file has not been tampered with by recomputing the hash of all lines above this one.`
    await fs.writeFile(filePath, withHash, 'utf-8')

    return { path: filePath, checksum, warnings: warnings.length > 0 ? warnings : undefined }
  }

  private buildCSV(
    options: ExportOptions,
    accounts: BankAccount[],
    portfolios: Portfolio[],
    portfolioAssets: { portfolio: string; assets: import('../../shared/schema').Asset[] }[],
    nonLiquid: NonLiquidAsset[],
    goalList: Goal[],
  ): string {
    const all = options.sections.length === 0
    const rows: string[][] = [
      ['OmniFin Financial Report'],
      [`Generated: ${new Date().toLocaleString()}`],
      [`Period: ${options.period}`],
      [],
    ]

    if ((all || options.sections.includes('transactions')) && accounts.length > 0) {
      rows.push(['BANK ACCOUNTS'])
      rows.push(['Bank', 'IBAN', 'Balance', 'Currency'])
      accounts.forEach((a) => rows.push([a.label ?? a.bankName, a.iban, String(a.balance), a.currency]))
      rows.push([])
    }

    if ((all || options.sections.includes('portfolio')) && portfolios.length > 0) {
      rows.push(['INVESTMENT PORTFOLIOS'])
      rows.push(['Name', 'Platform', 'Type', 'Total Value', 'Currency'])
      portfolios.forEach((p) => rows.push([p.name, p.platform, p.type, String(p.totalValue), p.currency]))
      rows.push([])

      const flatAssets = portfolioAssets.flatMap((pa) => pa.assets)
      if (flatAssets.length > 0) {
        rows.push(['PORTFOLIO HOLDINGS'])
        rows.push(['Portfolio', 'Symbol', 'Name', 'Quantity', 'Price', 'Value', 'Currency'])
        for (const pa of portfolioAssets) {
          pa.assets.forEach((a) =>
            rows.push([
              pa.portfolio, a.symbol, a.name,
              String(a.quantity), String(a.currentPrice),
              String(Math.round(a.quantity * a.currentPrice * 100) / 100),
              a.currency,
            ])
          )
        }
        rows.push([])
      }
    }

    if ((all || options.sections.includes('assets')) && nonLiquid.length > 0) {
      rows.push(['NON-LIQUID ASSETS'])
      rows.push(['Name', 'Category', 'Estimated Value', 'Purchase Price'])
      nonLiquid.forEach((a) =>
        rows.push([a.name, a.category, String(a.estimatedValue), a.purchasePrice != null ? String(a.purchasePrice) : ''])
      )
      rows.push([])
    }

    if ((all || options.sections.includes('goals')) && goalList.length > 0) {
      rows.push(['FINANCIAL GOALS'])
      rows.push(['Name', 'Type', 'Details'])
      goalList.forEach((g) => {
        if (g.type === 'savings') {
          rows.push([g.name, 'Savings', `${g.currentAmount} / ${g.targetAmount} EUR`])
        } else {
          rows.push([g.name, 'Expense Budget', `${g.limitAmount} EUR / ${g.period}`])
        }
      })
      rows.push([])
    }

    return rows
      .map((row) =>
        row
          .map((cell) => (cell.includes(',') || cell.includes('\n') ? `"${cell.replace(/"/g, '""')}"` : cell))
          .join(',')
      )
      .join('\n')
  }

  // ── PDF ──────────────────────────────────────────────────────────────────────

  private async writePDF(
    options: ExportOptions,
    filePath: string,
    accounts: BankAccount[],
    portfolios: Portfolio[],
    portfolioAssets: { portfolio: string; assets: import('../../shared/schema').Asset[] }[],
    nonLiquid: NonLiquidAsset[],
    goalList: Goal[],
    warnings: string[],
  ): Promise<ExportResult> {
    const html     = this.buildHTML(options, accounts, portfolios, portfolioAssets, nonLiquid, goalList, warnings)
    const tempPath = path.join(app.getPath('temp'), `omnifin-report-${Date.now()}.html`)
    await fs.writeFile(tempPath, html, 'utf-8')

    const win = new BrowserWindow({
      show:   false,
      width:  1200,
      height: 900,
      webPreferences: { nodeIntegration: false, contextIsolation: true },
    })

    try {
      await win.loadURL(`file://${tempPath}`)
      const pdfBuffer = await win.webContents.printToPDF({ printBackground: true, pageSize: 'A4' })
      const buf       = Buffer.from(pdfBuffer)

      // File too large: warn and still write (PDF can't be split without a library)
      if (buf.byteLength > SIZE_LIMIT_BYTES) {
        warnings.push(`PDF exceeded 5 MB (${(buf.byteLength / 1024 / 1024).toFixed(1)} MB) — consider using CSV format for large datasets or reducing the selected sections`)
      }

      await fs.writeFile(filePath, buf)

      const checksum = this.sha256(buf)
      // Write sidecar .sha256 file
      await fs.writeFile(`${filePath}.sha256`, `${checksum}  ${path.basename(filePath)}\n`, 'utf-8')

      return { path: filePath, checksum, warnings: warnings.length > 0 ? warnings : undefined }
    } finally {
      win.destroy()
      await fs.unlink(tempPath).catch(() => {})
    }
  }

  private buildHTML(
    options: ExportOptions,
    accounts: BankAccount[],
    portfolios: Portfolio[],
    portfolioAssets: { portfolio: string; assets: import('../../shared/schema').Asset[] }[],
    nonLiquid: NonLiquidAsset[],
    goalList: Goal[],
    warnings: string[],
  ): string {
    const all              = options.sections.length === 0
    const totalBankBalance = accounts.reduce((s, a) => s + a.balance, 0)
    const totalPortfolio   = portfolios.reduce((s, p) => s + p.totalValue, 0)
    const netWorth         = totalBankBalance + totalPortfolio

    const fmt = (n: number) => `€${n.toLocaleString('el-GR', { minimumFractionDigits: 2 })}`
    const pct = (cur: number, tot: number) => Math.min(100, Math.round((cur / (tot || 1)) * 100))

    return `<!DOCTYPE html>
<html lang="en"><head>
  <meta charset="UTF-8">
  <title>OmniFin Financial Report</title>
  <style>
    *{box-sizing:border-box;margin:0;padding:0}
    body{font-family:'Segoe UI',Arial,sans-serif;color:#1f2937;background:#fff;padding:40px;font-size:13px}
    .hdr{display:flex;justify-content:space-between;align-items:flex-start;margin-bottom:32px;padding-bottom:16px;border-bottom:3px solid #00c896}
    .logo{font-size:26px;font-weight:700;color:#00c896}
    .meta{text-align:right;color:#6b7280;font-size:12px;line-height:1.6}
    .summary{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-bottom:28px}
    .kpi{background:#f9fafb;border:1px solid #e5e7eb;border-radius:8px;padding:16px}
    .kpi-label{font-size:11px;font-weight:600;color:#9ca3af;text-transform:uppercase;letter-spacing:.04em;margin-bottom:4px}
    .kpi-value{font-size:22px;font-weight:700;color:#00c896}
    h2{font-size:15px;font-weight:700;color:#1f2937;margin:24px 0 10px;padding-bottom:6px;border-bottom:1px solid #e5e7eb}
    table{width:100%;border-collapse:collapse;margin-bottom:20px}
    th{background:#f3f4f6;text-align:left;padding:9px 12px;font-size:12px;color:#374151;border:1px solid #e5e7eb;font-weight:600}
    td{padding:9px 12px;font-size:12px;border:1px solid #e5e7eb;color:#374151}
    tr:nth-child(even) td{background:#f9fafb}
    .green{color:#10b981;font-weight:600}
    .badge{display:inline-block;padding:2px 7px;border-radius:4px;font-size:10px;font-weight:700}
    .b-brokerage{background:#dbeafe;color:#1d4ed8}.b-crypto{background:#fef3c7;color:#92400e}
    .b-savings{background:#d1fae5;color:#065f46}.b-expense{background:#fce7f3;color:#9d174d}
    .progress-track{width:100%;height:6px;background:#e5e7eb;border-radius:9999px;overflow:hidden;margin-top:4px}
    .progress-fill{height:100%;border-radius:9999px;background:#00c896}
    .warn-box{background:#fef9c3;border:1px solid #fde047;border-radius:6px;padding:10px 14px;margin-bottom:20px;font-size:12px;color:#713f12}
    .checksum{margin-top:40px;padding:12px;background:#f9fafb;border:1px solid #e5e7eb;border-radius:6px;font-family:monospace;font-size:10px;color:#6b7280;word-break:break-all}
    .footer{margin-top:20px;padding-top:16px;border-top:1px solid #e5e7eb;font-size:11px;color:#9ca3af;text-align:center}
  </style>
</head>
<body>
  <div class="hdr">
    <div class="logo">OmniFin</div>
    <div class="meta">
      <div style="font-weight:700;font-size:14px">Financial Report</div>
      <div>${new Date().toLocaleDateString('en-GB', { day: '2-digit', month: 'long', year: 'numeric' })}</div>
      <div>Confidential · Period: ${options.period}</div>
    </div>
  </div>

  ${warnings.length > 0 ? `
  <div class="warn-box">
    ⚠ This report may be incomplete: ${warnings.join('; ')}
  </div>` : ''}

  <div class="summary">
    <div class="kpi"><div class="kpi-label">Net Worth</div><div class="kpi-value">${fmt(netWorth)}</div></div>
    <div class="kpi"><div class="kpi-label">Bank Balances</div><div class="kpi-value">${fmt(totalBankBalance)}</div></div>
    <div class="kpi"><div class="kpi-label">Portfolio Value</div><div class="kpi-value">${fmt(totalPortfolio)}</div></div>
  </div>

  ${(all || options.sections.includes('transactions')) && accounts.length > 0 ? `
  <h2>Bank Accounts</h2>
  <table>
    <thead><tr><th>Bank</th><th>IBAN</th><th>Balance</th><th>Currency</th></tr></thead>
    <tbody>${accounts.map((a) => `
      <tr>
        <td>${a.label ? `<strong>${a.label}</strong><br><span style="color:#9ca3af">${a.bankName}</span>` : a.bankName}</td>
        <td style="font-family:monospace;font-size:11px">${a.iban}</td>
        <td class="green">${fmt(a.balance)}</td>
        <td>${a.currency}</td>
      </tr>`).join('')}
    </tbody>
  </table>` : ''}

  ${(all || options.sections.includes('portfolio')) && portfolios.length > 0 ? `
  <h2>Investment Portfolios</h2>
  <table>
    <thead><tr><th>Name</th><th>Platform</th><th>Type</th><th>Total Value</th></tr></thead>
    <tbody>${portfolios.map((p) => `
      <tr>
        <td>${p.name}</td><td>${p.platform}</td>
        <td><span class="badge b-${p.type}">${p.type}</span></td>
        <td class="green">${fmt(p.totalValue)}</td>
      </tr>`).join('')}
    </tbody>
  </table>
  ${portfolioAssets.flatMap((pa) => pa.assets).length > 0 ? `
  <h2>Portfolio Holdings</h2>
  <table>
    <thead><tr><th>Portfolio</th><th>Symbol</th><th>Asset</th><th>Qty</th><th>Price</th><th>Value</th></tr></thead>
    <tbody>${portfolioAssets.flatMap(({ portfolio, assets: al }) =>
      al.map((a) => `
      <tr>
        <td>${portfolio}</td>
        <td style="font-family:monospace;font-weight:700">${a.symbol}</td>
        <td>${a.name}</td><td>${a.quantity}</td>
        <td>${fmt(a.currentPrice)}</td>
        <td class="green">${fmt(a.quantity * a.currentPrice)}</td>
      </tr>`)).join('')}
    </tbody>
  </table>` : ''}` : ''}

  ${(all || options.sections.includes('assets')) && nonLiquid.length > 0 ? `
  <h2>Non-Liquid Assets</h2>
  <table>
    <thead><tr><th>Name</th><th>Category</th><th>Estimated Value</th><th>Purchase Price</th></tr></thead>
    <tbody>${nonLiquid.map((a) => `
      <tr>
        <td>${a.name}</td><td>${a.category}</td>
        <td class="green">${fmt(a.estimatedValue)}</td>
        <td>${a.purchasePrice != null ? fmt(a.purchasePrice) : '—'}</td>
      </tr>`).join('')}
    </tbody>
  </table>` : ''}

  ${(all || options.sections.includes('goals')) && goalList.length > 0 ? `
  <h2>Financial Goals</h2>
  <table>
    <thead><tr><th>Goal</th><th>Type</th><th>Progress</th></tr></thead>
    <tbody>${goalList.map((g) => g.type === 'savings' ? `
      <tr>
        <td>${g.name}</td>
        <td><span class="badge b-savings">Savings</span></td>
        <td>
          ${fmt(g.currentAmount)} / ${fmt(g.targetAmount)}
          (${pct(g.currentAmount, g.targetAmount)}%)
          <div class="progress-track"><div class="progress-fill" style="width:${pct(g.currentAmount, g.targetAmount)}%"></div></div>
        </td>
      </tr>` : `
      <tr>
        <td>${g.name}</td>
        <td><span class="badge b-expense">Budget</span></td>
        <td>Limit: ${fmt(g.limitAmount)} / ${g.period}</td>
      </tr>`).join('')}
    </tbody>
  </table>` : ''}

  <div class="checksum">
    SHA-256 integrity hash — verify this PDF using: sha256sum omnifin-report.pdf<br>
    Hash is stored in the accompanying <code>.sha256</code> sidecar file.
  </div>

  <div class="footer">Generated by OmniFin &bull; Confidential — for personal use only</div>
</body></html>`
  }
}
