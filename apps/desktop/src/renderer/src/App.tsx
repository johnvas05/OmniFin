import { useEffect, useRef } from 'react'
import { Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from './stores/authStore'
import MainLayout   from './components/layout/MainLayout'
import LoginPage    from './pages/LoginPage'
import Dashboard    from './pages/Dashboard'
import Accounts     from './pages/Accounts'
import Transactions from './pages/Transactions'
import Portfolio    from './pages/Portfolio'
import Assets       from './pages/Assets'
import AssetDetail  from './pages/AssetDetail'
import Groups       from './pages/Groups'
import Goals        from './pages/Goals'
import NewsFeed     from './pages/NewsFeed'
import Agent        from './pages/Agent'
import Support      from './pages/Support'
import Export       from './pages/Export'

export default function App(): React.JSX.Element {
  const { user, isChecking, checkAuth } = useAuthStore()
  const startupChecked = useRef(false)

  useEffect(() => {
    checkAuth()
  }, [checkAuth])

  // UC10 Alt Flow 1 Step 2 — fire once per session after login to surface pending transactions
  useEffect(() => {
    if (!user || startupChecked.current) return
    startupChecked.current = true
    window.api['transaction:checkUncategorized']().catch(console.error)
  }, [user])

  if (isChecking) {
    return (
      <div style={{
        minHeight:      '100vh',
        display:        'flex',
        alignItems:     'center',
        justifyContent: 'center',
        background:     'var(--color-bg)',
        color:          'var(--color-text-muted)',
        fontSize:       '0.9375rem',
      }}>
        Loading…
      </div>
    )
  }

  if (!user) {
    return <LoginPage />
  }

  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"    element={<Dashboard />} />
        <Route path="accounts"     element={<Accounts />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="portfolio"    element={<Portfolio />} />
        <Route path="assets"       element={<Assets />} />
        <Route path="assets/:id"   element={<AssetDetail />} />
        <Route path="groups"       element={<Groups />} />
        <Route path="goals"        element={<Goals />} />
        <Route path="news"         element={<NewsFeed />} />
        <Route path="agent"        element={<Agent />} />
        <Route path="support"      element={<Support />} />
        <Route path="export"       element={<Export />} />
      </Route>
    </Routes>
  )
}
