import { Routes, Route, Navigate } from 'react-router-dom'
import MainLayout from './components/layout/MainLayout'
import Dashboard    from './pages/Dashboard'
import Accounts     from './pages/Accounts'
import Transactions from './pages/Transactions'
import Portfolio    from './pages/Portfolio'
import Assets       from './pages/Assets'
import Groups       from './pages/Groups'
import Goals        from './pages/Goals'
import NewsFeed     from './pages/NewsFeed'
import Agent        from './pages/Agent'
import Support      from './pages/Support'
import Export       from './pages/Export'

export default function App(): React.JSX.Element {
  return (
    <Routes>
      <Route path="/" element={<MainLayout />}>
        <Route index element={<Navigate to="/dashboard" replace />} />
        <Route path="dashboard"    element={<Dashboard />} />
        <Route path="accounts"     element={<Accounts />} />
        <Route path="transactions" element={<Transactions />} />
        <Route path="portfolio"    element={<Portfolio />} />
        <Route path="assets"       element={<Assets />} />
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
