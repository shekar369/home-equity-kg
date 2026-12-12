import { useState, useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'
import { Settings, Send, Bot, User, Loader2, AlertCircle, Trash2, ChevronDown, Lightbulb } from 'lucide-react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import type { Agent, Message } from '../types'
import { getAgents, getMessages, saveMessages, clearMessages } from '../lib/storage'

export default function ChatPage() {
  const navigate = useNavigate()
  const [agents, setAgents] = useState<Agent[]>(getAgents)
  const [selectedAgent, setSelectedAgent] = useState<Agent | null>(() => getAgents()[0] ?? null)
  const [messages, setMessages] = useState<Message[]>(() =>
    selectedAgent ? getMessages(selectedAgent.id) : []
  )
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [selectorOpen, setSelectorOpen] = useState(false)
  const bottomRef = useRef<HTMLDivElement>(null)

  // Reload agents when navigating back from settings
  useEffect(() => {
    const refreshed = getAgents()
    setAgents(refreshed)
    if (!selectedAgent && refreshed.length > 0) setSelectedAgent(refreshed[0])
  }, [])

  useEffect(() => {
    if (selectedAgent) setMessages(getMessages(selectedAgent.id))
  }, [selectedAgent])

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, loading])

  async function sendMessage() {
    if (!input.trim() || !selectedAgent || loading) return

    const userMsg: Message = {
      id: crypto.randomUUID(),
      role: 'user',
      content: input.trim(),
      timestamp: new Date().toISOString(),
    }
    const next = [...messages, userMsg]
    setMessages(next)
    saveMessages(selectedAgent.id, next)
    setInput('')
    setLoading(true)

    try {
      const res = await fetch(`${selectedAgent.url}/query`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question: userMsg.content }),
      })

      if (!res.ok) {
        const text = await res.text()
        throw new Error(`HTTP ${res.status}: ${text}`)
      }

      const data = await res.json()
      const assistantMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: data.answer ?? 'No answer returned.',
        intent: data.intent,
        recommendations: data.recommendations,
        toolCallsMade: data.tool_calls_made,
        timestamp: new Date().toISOString(),
      }
      const withReply = [...next, assistantMsg]
      setMessages(withReply)
      saveMessages(selectedAgent.id, withReply)
    } catch (err) {
      const errMsg: Message = {
        id: crypto.randomUUID(),
        role: 'assistant',
        content: `Failed to reach agent: ${err instanceof Error ? err.message : String(err)}`,
        timestamp: new Date().toISOString(),
        error: true,
      }
      const withErr = [...next, errMsg]
      setMessages(withErr)
      saveMessages(selectedAgent.id, withErr)
    } finally {
      setLoading(false)
    }
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage() }
  }

  function handleClear() {
    if (!selectedAgent) return
    if (!confirm('Clear this conversation?')) return
    clearMessages(selectedAgent.id)
    setMessages([])
  }

  function selectAgent(a: Agent) {
    setSelectedAgent(a)
    setSelectorOpen(false)
  }

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">

      {/* Sidebar */}
      <aside className="w-64 bg-slate-900 flex flex-col shrink-0">
        <div className="px-4 py-5 border-b border-slate-800">
          <div className="flex items-center gap-2">
            <Bot className="w-5 h-5 text-indigo-400" />
            <span className="text-white font-semibold text-sm">Agent Chat</span>
          </div>
        </div>

        {/* Agent list */}
        <div className="flex-1 overflow-y-auto py-3 px-2 space-y-1">
          <p className="text-xs text-slate-500 uppercase tracking-wide px-2 mb-2">Agents</p>
          {agents.length === 0 ? (
            <p className="text-xs text-slate-500 px-2">No agents yet. Add one in Settings.</p>
          ) : agents.map(a => (
            <button
              key={a.id}
              onClick={() => selectAgent(a)}
              className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors ${
                selectedAgent?.id === a.id
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800'
              }`}
            >
              <p className="font-medium truncate">{a.name}</p>
              <p className="text-xs opacity-60 truncate">{a.url}</p>
            </button>
          ))}
        </div>

        {/* Footer */}
        <div className="p-3 border-t border-slate-800">
          <button
            onClick={() => navigate('/settings')}
            className="w-full flex items-center gap-2 px-3 py-2 text-sm text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Settings className="w-4 h-4" /> Settings
          </button>
        </div>
      </aside>

      {/* Main chat area */}
      <div className="flex-1 flex flex-col min-w-0">

        {/* Chat header */}
        <header className="bg-white border-b border-gray-200 px-5 py-3 flex items-center justify-between shrink-0">
          {selectedAgent ? (
            <div>
              <h2 className="font-semibold text-gray-900 text-sm">{selectedAgent.name}</h2>
              <p className="text-xs text-gray-400 font-mono">{selectedAgent.url}</p>
            </div>
          ) : (
            <p className="text-sm text-gray-500">Select an agent to start chatting</p>
          )}
          {messages.length > 0 && (
            <button onClick={handleClear} className="text-gray-400 hover:text-red-500 transition-colors p-1.5 rounded-lg hover:bg-red-50">
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </header>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-5">
          {!selectedAgent && (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
              <Bot className="w-12 h-12 opacity-30" />
              <p className="text-sm">Select or add an agent from the sidebar.</p>
            </div>
          )}

          {selectedAgent && messages.length === 0 && !loading && (
            <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-3">
              <Bot className="w-12 h-12 opacity-30" />
              <p className="text-sm">Ask {selectedAgent.name} anything.</p>
            </div>
          )}

          {messages.map(msg => (
            <div key={msg.id} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
              <div className={`flex gap-3 max-w-[75%] ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>

                {/* Avatar */}
                <div className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 ${
                  msg.role === 'user' ? 'bg-indigo-600' : msg.error ? 'bg-red-100' : 'bg-white border border-gray-200'
                }`}>
                  {msg.role === 'user'
                    ? <User className="w-4 h-4 text-white" />
                    : msg.error
                      ? <AlertCircle className="w-4 h-4 text-red-500" />
                      : <Bot className="w-4 h-4 text-gray-600" />
                  }
                </div>

                <div className={`space-y-2 ${msg.role === 'user' ? 'items-end' : 'items-start'} flex flex-col`}>
                  {/* Bubble */}
                  <div className={`px-4 py-3 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user'
                      ? 'bg-indigo-600 text-white rounded-tr-sm'
                      : msg.error
                        ? 'bg-red-50 border border-red-200 text-red-800 rounded-tl-sm'
                        : 'bg-white border border-gray-200 text-gray-800 shadow-sm rounded-tl-sm'
                  }`}>
                    {msg.role === 'assistant' && !msg.error ? (
                      <div className="prose prose-sm max-w-none prose-p:my-1">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{msg.content}</ReactMarkdown>
                      </div>
                    ) : (
                      <p>{msg.content}</p>
                    )}
                  </div>

                  {/* Metadata */}
                  {msg.intent && (
                    <span className="text-xs text-gray-400 px-1">
                      Intent: <span className="font-medium text-indigo-500">{msg.intent}</span>
                      {msg.toolCallsMade && msg.toolCallsMade.length > 0 && (
                        <> · {msg.toolCallsMade.length} tool call{msg.toolCallsMade.length > 1 ? 's' : ''}</>
                      )}
                    </span>
                  )}

                  {/* Recommendations */}
                  {msg.recommendations && msg.recommendations.length > 0 && (
                    <div className="bg-amber-50 border border-amber-200 rounded-xl px-3 py-2 text-xs text-amber-800 space-y-1 w-full">
                      <div className="flex items-center gap-1 font-medium mb-1">
                        <Lightbulb className="w-3 h-3" /> Follow-up suggestions
                      </div>
                      {msg.recommendations.map((r, i) => (
                        <button
                          key={i}
                          className="block w-full text-left hover:text-amber-900 hover:underline"
                          onClick={() => { setInput(r) }}
                        >
                          → {r}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="flex gap-3">
                <div className="w-8 h-8 rounded-full bg-white border border-gray-200 flex items-center justify-center">
                  <Bot className="w-4 h-4 text-gray-600" />
                </div>
                <div className="bg-white border border-gray-200 rounded-2xl rounded-tl-sm px-4 py-3 shadow-sm">
                  <Loader2 className="w-4 h-4 text-gray-400 animate-spin" />
                </div>
              </div>
            </div>
          )}

          <div ref={bottomRef} />
        </div>

        {/* Input */}
        <div className="bg-white border-t border-gray-200 px-4 py-3 shrink-0">
          <div className="flex items-end gap-3 max-w-3xl mx-auto">
            <textarea
              className="flex-1 border border-gray-300 rounded-xl px-4 py-2.5 text-sm resize-none focus:outline-none focus:ring-2 focus:ring-indigo-400 min-h-[42px] max-h-32"
              placeholder={selectedAgent ? `Ask ${selectedAgent.name} anything…` : 'Select an agent first'}
              value={input}
              rows={1}
              disabled={!selectedAgent || loading}
              onChange={e => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
            />
            <button
              onClick={sendMessage}
              disabled={!input.trim() || !selectedAgent || loading}
              className="w-10 h-10 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-200 text-white rounded-xl flex items-center justify-center transition-colors shrink-0"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
            </button>
          </div>
        </div>

      </div>
    </div>
  )
}
