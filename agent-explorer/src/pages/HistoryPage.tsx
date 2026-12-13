import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowLeft, Trash2, ChevronDown, ChevronRight,
  CheckCircle2, XCircle, Loader2, Brain, Wrench, GitBranch,
} from 'lucide-react'
import { getHistory, clearHistory } from '../lib/storage'
import type { RunTrace } from '../types'

function RunRow({ run }: { run: RunTrace }) {
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)

  const totalMs = run.end_time
    ? new Date(run.end_time).getTime() - new Date(run.start_time).getTime()
    : null
  const dateStr = new Date(run.start_time).toLocaleString()

  return (
    <div
      className="rounded-xl overflow-hidden mb-3 border"
      style={{ borderColor: '#1a2535', background: '#0d1526' }}
    >
      <div className="flex items-center gap-3 px-4 py-3">
        {/* Expand toggle */}
        <button
          className="shrink-0 text-slate-500 hover:text-slate-200 transition-colors"
          onClick={() => setOpen(o => !o)}
          title="Expand timeline"
        >
          {open
            ? <ChevronDown  className="w-4 h-4" />
            : <ChevronRight className="w-4 h-4" />}
        </button>

        {/* Status icon */}
        <div className="shrink-0">
          {run.status === 'done'    && <CheckCircle2 className="w-4 h-4 text-emerald-400" />}
          {run.status === 'error'   && <XCircle      className="w-4 h-4 text-red-400"     />}
          {run.status === 'running' && <Loader2      className="w-4 h-4 text-indigo-400 animate-spin" />}
        </div>

        {/* Question + date */}
        <div className="flex-1 min-w-0 cursor-pointer" onClick={() => setOpen(o => !o)}>
          <p className="text-sm font-medium text-slate-200 truncate">{run.question}</p>
          <p className="text-xs text-slate-600">{dateStr}</p>
        </div>

        {/* Stats */}
        <div className="flex items-center gap-3 text-xs text-slate-500 shrink-0">
          <span className="flex items-center gap-1 text-indigo-400">
            <Brain className="w-3 h-3" />{run.llmCallCount}
          </span>
          <span className="flex items-center gap-1 text-violet-400">
            <Wrench className="w-3 h-3" />{run.toolCallCount}
          </span>
          {totalMs != null && <span>{(totalMs / 1000).toFixed(1)}s</span>}
        </div>

        {/* View Flow button — only for completed runs */}
        {run.status === 'done' && (
          <button
            onClick={() => navigate(`/flow/${run.run_id}`)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium transition-all shrink-0"
            style={{
              background: 'rgba(99,102,241,0.1)',
              color: '#a5b4fc',
              border: '1px solid rgba(99,102,241,0.25)',
            }}
            title="View full E2E pipeline flow diagram"
          >
            <GitBranch className="w-3 h-3" />
            <span className="hidden sm:inline">View Flow</span>
          </button>
        )}
      </div>

      {open && (
        <div
          className="px-4 py-3 border-t space-y-2"
          style={{ borderColor: '#1a2535', background: '#080d1a' }}
        >
          <p className="text-xs text-slate-600 font-mono">{run.run_id}</p>
          <p className="text-xs text-slate-500">
            Tokens: ↓{run.totalTokens.input}&nbsp;in · ↑{run.totalTokens.output}&nbsp;out
          </p>

          <div className="space-y-1 mt-2">
            {run.events
              .filter(e =>
                ['node_start', 'node_end', 'llm_end', 'tool_end', 'error'].includes(e.type),
              )
              .map((e, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <span className="text-slate-600 w-20 shrink-0 font-mono">
                    {new Date(e.timestamp).toLocaleTimeString([], {
                      hour12: false,
                      hour: '2-digit',
                      minute: '2-digit',
                      second: '2-digit',
                    })}
                  </span>
                  <span
                    className={`font-medium ${
                      e.type === 'node_start' ? 'text-indigo-400' :
                      e.type === 'node_end'   ? 'text-emerald-400' :
                      e.type === 'llm_end'    ? 'text-blue-400' :
                      e.type === 'tool_end'   ? 'text-violet-400' :
                      'text-red-400'
                    }`}
                  >
                    {e.type === 'node_start' && `▶ ${e.node}`}
                    {e.type === 'node_end'   && `✓ ${e.node}`}
                    {e.type === 'llm_end'    &&
                      `🤖 ${e.model} (${e.tokens?.input ?? 0}↓ ${e.tokens?.output ?? 0}↑)`}
                    {e.type === 'tool_end'   && `🔧 ${e.tool_name}`}
                    {e.type === 'error'      && `✗ ${e.error}`}
                  </span>
                </div>
              ))}
          </div>
        </div>
      )}
    </div>
  )
}

export default function HistoryPage() {
  const navigate = useNavigate()
  const [history, setHistory] = useState<RunTrace[]>(getHistory)

  function handleClear() {
    if (!confirm('Clear all run history?')) return
    clearHistory()
    setHistory([])
  }

  return (
    <div className="min-h-screen" style={{ background: '#080d1a' }}>
      <header
        className="flex items-center gap-3 px-5 py-3 border-b"
        style={{ background: '#0d1526', borderColor: '#1a2535' }}
      >
        <button
          onClick={() => navigate('/')}
          className="text-slate-500 hover:text-slate-200 transition-colors"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-base font-semibold text-slate-200 flex-1">Run History</h1>
        {history.length > 0 && (
          <button
            onClick={handleClear}
            className="flex items-center gap-1.5 text-xs text-red-500 hover:text-red-400 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5" /> Clear All
          </button>
        )}
      </header>

      <div className="max-w-3xl mx-auto px-5 py-6">
        {history.length === 0 ? (
          <div className="text-center py-16 text-slate-600">
            <Brain className="w-10 h-10 mx-auto mb-2 opacity-20" />
            <p className="text-sm">No runs recorded yet.</p>
          </div>
        ) : (
          <>
            <p className="text-xs text-slate-600 mb-4">
              {history.length} run{history.length > 1 ? 's' : ''} recorded
            </p>
            {history.map(run => <RunRow key={run.run_id} run={run} />)}
          </>
        )}
      </div>
    </div>
  )
}
