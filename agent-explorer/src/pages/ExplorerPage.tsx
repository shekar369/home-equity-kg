import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { History, Settings, Send, Loader2, XCircle, Activity } from 'lucide-react'
import PipelineDiagram from '../components/PipelineDiagram'
import TracePanel from '../components/TracePanel'
import { useAgentStream } from '../hooks/useAgentStream'
import { getConfig } from '../lib/storage'

export default function ExplorerPage() {
  const navigate = useNavigate()
  const { currentRun, isStreaming, startRun, cancel } = useAgentStream()
  const [question, setQuestion] = useState('')
  const config = getConfig()

  async function handleAsk() {
    const q = question.trim()
    if (!q || isStreaming) return
    setQuestion('')
    await startRun(config.streamUrl, q)
  }

  function handleKeyDown(e: React.KeyboardEvent) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); void handleAsk() }
  }

  const run = currentRun
  const totalMs = run?.end_time
    ? new Date(run.end_time).getTime() - new Date(run.start_time).getTime()
    : null

  return (
    <div className="flex flex-col h-screen bg-gray-100">

      {/* Top bar */}
      <header className="bg-slate-900 text-white px-5 py-3 flex items-center gap-3 shrink-0">
        <Activity className="w-5 h-5 text-indigo-400" />
        <span className="font-semibold text-sm flex-1">Agent Explorer</span>
        <span className="text-xs text-slate-400 font-mono hidden sm:block">{config.streamUrl}</span>
        <button onClick={() => navigate('/history')} className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors" title="Run history">
          <History className="w-4 h-4" />
        </button>
        <button onClick={() => navigate('/settings')} className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800 transition-colors" title="Settings">
          <Settings className="w-4 h-4" />
        </button>
      </header>

      {/* Question input bar */}
      <div className="bg-white border-b border-gray-200 px-4 py-3 shrink-0">
        <div className="flex items-center gap-3 max-w-5xl mx-auto">
          <input
            className="flex-1 border border-gray-300 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
            placeholder="Ask a question to trace the full agent pipeline…"
            value={question}
            disabled={isStreaming}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
          />
          {isStreaming ? (
            <button
              onClick={cancel}
              className="flex items-center gap-2 px-4 py-2 bg-red-100 text-red-700 hover:bg-red-200 rounded-xl text-sm font-medium transition-colors"
            >
              <XCircle className="w-4 h-4" /> Stop
            </button>
          ) : (
            <button
              onClick={() => void handleAsk()}
              disabled={!question.trim()}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 disabled:bg-gray-200 text-white disabled:text-gray-400 rounded-xl text-sm font-medium transition-colors"
            >
              <Send className="w-4 h-4" /> Ask
            </button>
          )}
        </div>

        {/* Live stats strip */}
        {run && (
          <div className="flex items-center gap-6 mt-2 max-w-5xl mx-auto text-xs text-gray-500">
            <span>
              {run.status === 'running' && <Loader2 className="inline w-3 h-3 mr-1 animate-spin text-blue-500" />}
              {run.status === 'done' && <span className="text-green-600 font-medium">✓ Done</span>}
              {run.status === 'error' && <span className="text-red-600 font-medium">✗ Error</span>}
              {run.status === 'running' && <span className="text-blue-600 font-medium">Running…</span>}
            </span>
            <span>🤖 {run.llmCallCount} LLM</span>
            <span>🔧 {run.toolCallCount} tools</span>
            <span>↓{run.totalTokens.input} ↑{run.totalTokens.output} tokens</span>
            {totalMs != null && <span>⏱ {(totalMs / 1000).toFixed(2)}s</span>}
            <span className="text-gray-400 font-mono truncate hidden md:block">{run.run_id.slice(0, 16)}…</span>
          </div>
        )}
      </div>

      {/* Main split: diagram + trace */}
      <div className="flex flex-1 min-h-0 gap-0">

        {/* ReactFlow diagram — left 60% */}
        <div className="flex-[6] min-w-0 border-r border-gray-200 bg-white" style={{ minHeight: 0 }}>
          <PipelineDiagram run={run} />
        </div>

        {/* Trace panel — right 40% */}
        <div className="flex-[4] min-w-0 bg-gray-50 overflow-hidden flex flex-col">
          <TracePanel run={run} />
        </div>

      </div>
    </div>
  )
}
