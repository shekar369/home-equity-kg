import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { History, Settings, Send, Loader2, XCircle, Telescope, GitBranch } from 'lucide-react'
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
    <div className="flex flex-col h-screen" style={{ background: '#080d1a' }}>

      {/* ── Top bar ── */}
      <header
        className="flex items-center gap-3 px-5 py-3 shrink-0 border-b"
        style={{ background: '#0d1526', borderColor: '#1a2535' }}
      >
        <Telescope className="w-5 h-5 text-indigo-400" />
        <span className="font-semibold text-sm flex-1 text-slate-200 tracking-wide">
          Agent Explorer
        </span>
        <span className="text-xs text-slate-600 font-mono hidden sm:block">{config.streamUrl}</span>

        <button
          onClick={() => navigate('/history')}
          className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-indigo-950/50 transition-colors"
          title="Run history"
        >
          <History className="w-4 h-4" />
        </button>
        <button
          onClick={() => navigate('/settings')}
          className="text-slate-500 hover:text-indigo-400 p-1.5 rounded-lg hover:bg-indigo-950/50 transition-colors"
          title="Settings"
        >
          <Settings className="w-4 h-4" />
        </button>
      </header>

      {/* ── Input + live stats ── */}
      <div
        className="px-4 py-3 shrink-0 border-b"
        style={{ background: '#0d1526', borderColor: '#1a2535' }}
      >
        <div className="flex items-center gap-3 max-w-5xl mx-auto">
          <input
            className="flex-1 rounded-xl px-4 py-2 text-sm text-slate-200 placeholder-slate-600 focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all"
            style={{ background: '#111827', border: '1px solid #1e293b' }}
            placeholder="Ask a question to trace the full agent pipeline…"
            value={question}
            disabled={isStreaming}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={handleKeyDown}
          />

          {isStreaming ? (
            <button
              onClick={cancel}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-colors"
              style={{ background: 'rgba(220,38,38,0.15)', color: '#fca5a5', border: '1px solid rgba(220,38,38,0.3)' }}
            >
              <XCircle className="w-4 h-4" /> Stop
            </button>
          ) : (
            <button
              onClick={() => void handleAsk()}
              disabled={!question.trim()}
              className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition-all"
              style={question.trim()
                ? { background: '#4f46e5', color: '#fff', boxShadow: '0 0 15px rgba(99,102,241,0.4)' }
                : { background: '#1e293b', color: '#475569', cursor: 'not-allowed' }
              }
            >
              <Send className="w-4 h-4" /> Ask
            </button>
          )}
        </div>

        {/* Live stats strip */}
        {run && (
          <div className="flex items-center gap-5 mt-2 max-w-5xl mx-auto text-xs">
            <span>
              {run.status === 'running' && (
                <span className="flex items-center gap-1 text-indigo-400">
                  <Loader2 className="w-3 h-3 animate-spin" /> Running…
                </span>
              )}
              {run.status === 'done'  && <span className="text-emerald-400 font-medium">✓ Done</span>}
              {run.status === 'error' && <span className="text-red-400 font-medium">✗ Error</span>}
            </span>
            <span className="text-indigo-400">🤖 {run.llmCallCount} LLM</span>
            <span className="text-violet-400">⚡ {run.toolCallCount} tools</span>
            <span className="text-slate-500">↓{run.totalTokens.input} ↑{run.totalTokens.output} tokens</span>
            {totalMs != null && (
              <span className="text-slate-500">⏱ {(totalMs / 1000).toFixed(2)}s</span>
            )}
            <span className="text-slate-700 font-mono truncate hidden md:block">
              {run.run_id.slice(0, 16)}…
            </span>
            {run.status === 'done' && (
              <button
                onClick={() => navigate(`/flow/${run.run_id}`)}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-medium transition-all ml-auto"
                style={{
                  background: 'rgba(99,102,241,0.12)',
                  color: '#a5b4fc',
                  border: '1px solid rgba(99,102,241,0.3)',
                }}
                title="View full E2E pipeline flow diagram"
              >
                <GitBranch className="w-3 h-3" /> View Flow
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Main split ── */}
      <div className="flex flex-1 min-h-0">

        {/* Pipeline diagram — 60% */}
        <div
          className="flex-[6] min-w-0 border-r"
          style={{ borderColor: '#1a2535', background: '#080d1a' }}
        >
          <PipelineDiagram run={run} />
        </div>

        {/* Trace panel — 40% */}
        <div
          className="flex-[4] min-w-0 overflow-hidden flex flex-col"
          style={{ background: '#0d1526' }}
        >
          <TracePanel run={run} />
        </div>

      </div>
    </div>
  )
}
