import { BrowserRouter, Routes, Route } from 'react-router-dom'
import ExplorerPage from './pages/ExplorerPage'
import HistoryPage from './pages/HistoryPage'
import SettingsPage from './pages/SettingsPage'
import FlowPage from './pages/FlowPage'

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ExplorerPage />} />
        <Route path="/history" element={<HistoryPage />} />
        <Route path="/settings" element={<SettingsPage />} />
        <Route path="/flow/:runId" element={<FlowPage />} />
      </Routes>
    </BrowserRouter>
  )
}
