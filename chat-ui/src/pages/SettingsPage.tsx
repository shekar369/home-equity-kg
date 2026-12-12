import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Trash2, Edit2, ArrowLeft, Bot, Save, X } from 'lucide-react'
import type { Agent } from '../types'
import { getAgents, saveAgents } from '../lib/storage'

function emptyForm(): Omit<Agent, 'id' | 'createdAt'> {
  return { name: '', url: '', description: '' }
}

export default function SettingsPage() {
  const navigate = useNavigate()
  const [agents, setAgents] = useState<Agent[]>(getAgents)
  const [form, setForm] = useState(emptyForm())
  const [editingId, setEditingId] = useState<string | null>(null)
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState('')

  function persist(next: Agent[]) {
    setAgents(next)
    saveAgents(next)
  }

  function validate() {
    if (!form.name.trim()) return 'Name is required.'
    if (!form.url.trim()) return 'URL is required.'
    try { new URL(form.url) } catch { return 'URL must be a valid URL (e.g. http://localhost:8001).' }
    return ''
  }

  function handleSave() {
    const err = validate()
    if (err) { setError(err); return }

    if (editingId) {
      persist(agents.map(a => a.id === editingId ? { ...a, ...form } : a))
    } else {
      const newAgent: Agent = {
        id: crypto.randomUUID(), createdAt: new Date().toISOString(), ...form,
      }
      persist([...agents, newAgent])
    }
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm())
    setError('')
  }

  function handleEdit(a: Agent) {
    setForm({ name: a.name, url: a.url, description: a.description })
    setEditingId(a.id)
    setShowForm(true)
    setError('')
  }

  function handleDelete(id: string) {
    if (confirm('Delete this agent?')) persist(agents.filter(a => a.id !== id))
  }

  function handleCancel() {
    setShowForm(false)
    setEditingId(null)
    setForm(emptyForm())
    setError('')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center gap-3">
        <button onClick={() => navigate('/')} className="text-gray-500 hover:text-gray-900 transition-colors">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold text-gray-900">Agent Settings</h1>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8 space-y-6">

        {/* Agent list */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-sm font-semibold text-gray-700 uppercase tracking-wide">Configured Agents</h2>
            <button
              onClick={() => { setShowForm(true); setEditingId(null); setForm(emptyForm()) }}
              className="flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-800 font-medium"
            >
              <Plus className="w-4 h-4" /> Add Agent
            </button>
          </div>

          {agents.length === 0 ? (
            <div className="text-center py-12 bg-white rounded-xl border border-gray-200">
              <Bot className="w-10 h-10 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No agents configured yet.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {agents.map(a => (
                <div key={a.id} className="bg-white rounded-xl border border-gray-200 px-4 py-3 flex items-center gap-3">
                  <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-indigo-600" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900">{a.name}</p>
                    <p className="text-xs text-gray-500 font-mono truncate">{a.url}</p>
                    {a.description && <p className="text-xs text-gray-400 truncate">{a.description}</p>}
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button onClick={() => handleEdit(a)} className="p-1.5 text-gray-400 hover:text-indigo-600 rounded-lg hover:bg-indigo-50 transition-colors">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(a.id)} className="p-1.5 text-gray-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Add/Edit form */}
        {showForm && (
          <div className="bg-white rounded-xl border border-indigo-200 p-5 shadow-sm">
            <h3 className="text-sm font-semibold text-gray-900 mb-4">
              {editingId ? 'Edit Agent' : 'New Agent'}
            </h3>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Name *</label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  placeholder="Home Equity KG Agent"
                  value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Base URL *</label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm font-mono focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  placeholder="http://localhost:8001"
                  value={form.url}
                  onChange={e => setForm(f => ({ ...f, url: e.target.value }))}
                />
                <p className="text-xs text-gray-400 mt-1">POST /query will be called at this URL.</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
                <input
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
                  placeholder="Answers questions about Home Equity data"
                  value={form.description}
                  onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                />
              </div>
            </div>

            {error && <p className="mt-3 text-xs text-red-600">{error}</p>}

            <div className="flex justify-end gap-2 mt-4">
              <button onClick={handleCancel} className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-gray-900 px-3 py-1.5 rounded-lg hover:bg-gray-100">
                <X className="w-4 h-4" /> Cancel
              </button>
              <button onClick={handleSave} className="flex items-center gap-1.5 text-sm text-white bg-indigo-600 hover:bg-indigo-700 px-4 py-1.5 rounded-lg font-medium">
                <Save className="w-4 h-4" /> Save
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
