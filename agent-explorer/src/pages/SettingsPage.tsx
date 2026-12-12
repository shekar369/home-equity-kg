import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Save } from 'lucide-react'
import type { AgentConfig } from '../types'
import { getConfig, saveConfig } from '../lib/storage'

export default function SettingsPage() {
  const navigate = useNavigate()
  const [form, setForm] = useState<AgentConfig>(getConfig)
  const [saved, setSaved] = useState(false)

  function handleSave() {
    saveConfig(form)
    setSaved(true)
    setTimeout(() => setSaved(false), 2000)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-5 py-3 flex items-center gap-3">
        <button onClick={() => navigate('/')} className="text-gray-500 hover:text-gray-900">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold text-gray-900">Explorer Settings</h1>
      </header>

      <div className="max-w-xl mx-auto px-5 py-8">
        <div className="bg-white rounded-xl border border-gray-200 p-6 space-y-4">
          <h2 className="text-sm font-semibold text-gray-700">Target Agent</h2>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Agent Name</label>
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              placeholder="Home Equity KG Agent"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Stream URL (POST /stream)</label>
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
              value={form.streamUrl}
              onChange={e => setForm(f => ({ ...f, streamUrl: e.target.value }))}
              placeholder="http://localhost:8001/stream"
            />
            <p className="text-xs text-gray-400 mt-1">
              Must accept <code className="bg-gray-100 px-1 rounded">POST &#123;"question": "..."&#125;</code> and return SSE events.
            </p>
          </div>

          <div>
            <label className="block text-xs font-medium text-gray-700 mb-1">Query URL (for reference)</label>
            <input
              className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
              value={form.queryUrl}
              onChange={e => setForm(f => ({ ...f, queryUrl: e.target.value }))}
              placeholder="http://localhost:8001/query"
            />
          </div>

          <button
            onClick={handleSave}
            className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-sm font-medium transition-colors"
          >
            <Save className="w-4 h-4" />
            {saved ? 'Saved!' : 'Save Configuration'}
          </button>
        </div>

        <div className="mt-6 bg-blue-50 border border-blue-100 rounded-xl p-4 text-xs text-blue-700 space-y-1">
          <p className="font-semibold">Expected SSE Event Types</p>
          {['run_start', 'node_start', 'node_end', 'llm_start', 'llm_end', 'tool_start', 'tool_end', 'run_end', 'error'].map(t => (
            <code key={t} className="block font-mono">{t}</code>
          ))}
        </div>
      </div>
    </div>
  )
}
