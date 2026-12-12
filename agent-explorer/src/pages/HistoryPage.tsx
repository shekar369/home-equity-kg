import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, Trash2, ChevronDown, ChevronRight, CheckCircle2, XCircle, Loader2, Brain, Wrench } from 'lucide-react'
import { getHistory, clearHistory } from '../lib/storage'
import type { RunTrace } from '../types'

function RunRow({ run }: { run: RunTrace }) {
  const [open, setOpen] = useState(false)
  const totalMs = run.end_time
    ? new Date(run.end_time).getTime() - new Date(run.start_time).getTime()
    : null
  const dateStr = new Date(run.start_time).toLocaleString()

  return (
    <div className="border border-gray-200 rounded-xl overflow-hidden mb-3">
      <button
        className="w-full flex items-center gap-3 px-4 py-3 bg-white hover:bg-gray-50 text-left"
        onClick={() => setOpen(o => !o)}
      >
        <div className="shrink-0">
          {run.status === 'done'    && <CheckCircle2 className="w-4 h-4 text-green-500" />}
          {run.status === 'error'   && <XCircle className="w-4 h-4 text-red-500" />}
          {run.status === 'running' && <Loader2 className="w-4 h-4 text-blue-500 animate-spin" />}
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-gray-900 truncate">{run.question}</p>
          <p className="text-xs text-gray-400">{dateStr}</p>
        </div>
        <div className="flex items-center gap-4 text-xs text-gray-500 shrink-0">
          <span className="flex items-center gap-1"><Brain className="w-3 h-3" />{run.llmCallCount}</span>
          <span className="flex items-center gap-1"><Wrench className="w-3 h-3" />{run.toolCallCount}</span>
          {totalMs != null && <span>{(totalMs / 1000).toFixed(2)}s</span>}
          {open ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </div>
      </button>

      {open && (
        <div className="bg-gray-50 border-t border-gray-100 px-4 py-3 space-y-2">
          <p className="text-xs text-gray-500 font-mono">{run.run_id}</p>
          <p className="text-xs font-medium text-gray-700">
            Tokens: ↓{run.totalTokens.input} in · ↑{run.totalTokens.output} out
          </p>

          {/* Event timeline */}
          <div className="space-y-1 mt-2">
            {run.events
              .filter(e => ['node_start', 'node_end', 'llm_end', 'tool_end', 'error'].includes(e.type))
              .map((e, i) => (
                <div key={i} className="flex items-start gap-2 text-xs">
                  <span className="text-gray-400 w-20 shrink-0 font-mono">
                    {new Date(e.timestamp).toLocaleTimeString([], { hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                  <span className={`font-medium ${
                    e.type === 'node_start'  ? 'text-blue-600' :
                    e.type === 'node_end'    ? 'text-green-600' :
                    e.type === 'llm_end'     ? 'text-indigo-600' :
                    e.type === 'tool_end'    ? 'text-purple-600' :
                    'text-red-600'
                  }`}>
                    {e.type === 'node_start'  && `▶ ${e.node}`}
                    {e.type === 'node_end'    && `✓ ${e.node}`}
                    {e.type === 'llm_end'     && `🤖 ${e.model} (${e.tokens?.input ?? 0}↓ ${e.tokens?.output ?? 0}↑)`}
                    {e.type === 'tool_end'    && `🔧 ${e.tool_name}`}
                    {e.type === 'error'       && `✗ ${e.error}`}
                  </span>
                </div>
              ))
            }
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
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-5 py-3 flex items-center gap-3">
        <button onClick={() => navigate('/')} className="text-gray-500 hover:text-gray-900">
          <ArrowLeft className="w-5 h-5" />
        </button>
        <h1 className="text-lg font-semibold text-gray-900 flex-1">Run History</h1>
        {history.length > 0 && (
          <button onClick={handleClear} className="flex items-center gap-1.5 text-sm text-red-500 hover:text-red-700">
            <Trash2 className="w-4 h-4" /> Clear All
          </button>
        )}
      </header>

      <div className="max-w-3xl mx-auto px-5 py-6">
        {history.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <Brain className="w-10 h-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No runs recorded yet.</p>
          </div>
        ) : (
          <>
            <p className="text-xs text-gray-500 mb-4">{history.length} run{history.length > 1 ? 's' : ''} recorded</p>
            {history.map(run => <RunRow key={run.run_id} run={run} />)}
          </>
        )}
      </div>
    </div>
  )
}
