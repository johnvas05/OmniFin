import { describe, it, expect, vi, beforeEach } from 'vitest'
import { Viem3Service } from '../../src/main/services/web3'

// ── Mock viem (Layer 2: strict API mocks) ─────────────────────────────────────
const { isAddressMock } = vi.hoisted(() => ({
  isAddressMock: vi.fn<[string], boolean>(),
}))

vi.mock('viem', () => ({ isAddress: isAddressMock }))

// ─────────────────────────────────────────────────────────────────────────────

describe('Viem3Service', () => {
  let svc: Viem3Service

  beforeEach(() => {
    vi.clearAllMocks()
    svc = new Viem3Service()
  })

  // ── isValidEVMAddress() ──────────────────────────────────────────────────────
  describe('isValidEVMAddress()', () => {
    it('returns true for a valid checksummed EVM address', () => {
      isAddressMock.mockReturnValue(true)
      expect(svc.isValidEVMAddress('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')).toBe(true)
      expect(isAddressMock).toHaveBeenCalledWith('0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045')
    })

    it('returns true for a lowercase address that viem accepts', () => {
      isAddressMock.mockReturnValue(true)
      expect(svc.isValidEVMAddress('0xd8da6bf26964af9d7eed9e03e53415d37aa96045')).toBe(true)
    })

    it('returns false for a non-hex string', () => {
      isAddressMock.mockReturnValue(false)
      expect(svc.isValidEVMAddress('not-an-address')).toBe(false)
    })

    it('returns false for an empty string', () => {
      isAddressMock.mockReturnValue(false)
      expect(svc.isValidEVMAddress('')).toBe(false)
    })

    it('returns false for an address with wrong length', () => {
      isAddressMock.mockReturnValue(false)
      expect(svc.isValidEVMAddress('0xd8dA6BF26964')).toBe(false)
    })

    it('returns false for a non-0x-prefixed string', () => {
      isAddressMock.mockReturnValue(false)
      expect(svc.isValidEVMAddress('d8dA6BF26964aF9D7eEd9e03E53415D37aA96045')).toBe(false)
    })

    it('delegates entirely to viem isAddress — no side-effects', () => {
      isAddressMock.mockReturnValue(true)
      svc.isValidEVMAddress('0x1234')
      expect(isAddressMock).toHaveBeenCalledTimes(1)
    })
  })

  // ── resolveChain() ───────────────────────────────────────────────────────────
  describe('resolveChain()', () => {
    it('resolves "ethereum" to chain id 1', () => {
      expect(svc.resolveChain('ethereum')).toBe(1)
    })

    it('resolves "polygon" to chain id 137', () => {
      expect(svc.resolveChain('polygon')).toBe(137)
    })

    it('resolves "arbitrum" to chain id 42161', () => {
      expect(svc.resolveChain('arbitrum')).toBe(42161)
    })

    it('resolves "optimism" to chain id 10', () => {
      expect(svc.resolveChain('optimism')).toBe(10)
    })

    it('resolves "base" to chain id 8453', () => {
      expect(svc.resolveChain('base')).toBe(8453)
    })

    it('is case-insensitive', () => {
      expect(svc.resolveChain('Ethereum')).toBe(1)
      expect(svc.resolveChain('POLYGON')).toBe(137)
    })

    it('returns null for an unknown chain', () => {
      expect(svc.resolveChain('solana')).toBeNull()
    })

    it('returns null for an empty string', () => {
      expect(svc.resolveChain('')).toBeNull()
    })

    it('returns null for a chain with numeric suffix that is not registered', () => {
      expect(svc.resolveChain('ethereum2')).toBeNull()
    })
  })
})
