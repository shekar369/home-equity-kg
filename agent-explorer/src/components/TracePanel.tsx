import { useState } from 'react'
import { ChevronDown, ChevronRight, BrainCircuit, Zap, CheckCircle2, Loader2, AlertCircle, Clock } from 'lucide-react'
import type { RunTrace, StreamEvent, NodeStatus } from '../types'

const STAGES = [
  { id: 'classify_intent',          label: 'Intent Classifier', icon: '🎯' },
  { id: 'plan_query',               label: 'Query Planner',     icon: '🗺️' },
  { id: 'execute',                  label: 'MCP Executor',      icon: '⚡' },
  { id: 'synthesize_answer',        label: 'Answer Synthesis',  icon: '✍️' },
  { id: 'generate_recommendations', label: 'Recommendations',   icon: '💡' },
]

// ── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: NodeStatus }) {
  if (status === 'running') return (
    <span className="flex items-center gap-1 text-indigo-400 text-xs font-medium">
      <Loader2 className="w-3 h-3 animate-spin" /> Running
    </span>
  )
  if (status === 'done') return (
    <span className="flex items-center gap-1 text-emerald-400 text-xs font-medium">
      <CheckCircle2 className="w-3 h-3" /> Done
    </span>
  )
  if (status === 'error') return (
    <span className="flex items-center gap-1 text-red-400 text-xs font-medium">
      <AlertCircle className="w-3 h-3" /> Error
    </span>
  )
  return <span className="text-slate-600 text-xs">Idle</span>
}

// ── LLM call card ─────────────────────────────────────────────────────────────

function LLMCard({ start, end }: { start: StreamEvent; end?: StreamEvent }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-indigo-900/60 bg-indigo-950/40 text-xs mb-1.5 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-indigo-900/20 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <span className="flex items-center gap-2 text-indigo-300 font-medium">
          <BrainCircuit className="w-3.5 h-3.5 text-indigo-400" />
          <span className="truncate max-w-[100px]">{start.model ?? 'LLM'}</span>
          {end?.tokens && (
            <span className="text-indigo-500 font-normal">
              {end.tokens.input}↓&nbsp;{end.tokens.output}↑
            </span>
          )}
        </span>
        {open
          ? <ChevronDown  className="w-3 h-3 text-indigo-500 flex-shrink-0" />
          : <ChevronRight className="w-3 h-3 text-indigo-500 flex-shrink-0" />
        }
      </button>
      {open && start.prompt_preview && (
        <pre className="px-3 pb-2.5 text-indigo-200/70 overflow-x-auto whitespace-pre-wrap break-all max-h-40 overflow-y-auto border-t border-indigo-900/40 pt-2 font-mono">
          {JSON.stringify(start.prompt_preview, null, 2)}
        </pre>
      )}
    </div>
  )
}

// ── Tool call card ────────────────────────────────────────────────────────────

function ToolCard({ start, end }: { start: StreamEvent; end?: StreamEvent }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-xl border border-violet-900/60 bg-violet-950/40 text-xs mb-1.5 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2 text-left hover:bg-violet-900/20 transition-colors"
        onClick={() => setOpen(o => !o)}
      >
        <span className="flex items-center gap-2 text-violet-300 font-medium">
          <Zap className="w-3.5 h-3.5 text-violet-400" />
          {start.tool_name ?? 'tool'}
        </span>
        {open
          ? <ChevronDown  className="w-3 h-3 text-violet-500 flex-shrink-0" />
          : <ChevronRight className="w-3 h-3 text-violet-500 flex-shrink-0" />
        }
      </button>
      {open && (
        <div className="px-3 pb-2.5 pt-1.5 border-t border-violet-900/40 space-y-2">
          {start.tool_input != null && (
            <div>
              <span className="text-violet-400 font-semibold uppercase tracking-wide" style={{ fontSize: 10 }}>Input</span>
              <pre className="text-violet-200/70 overflow-x-auto whitespace-pre-wrap break-all max-h-28 overflow-y-auto font-mono mt-0.5">
                {JSON.stringify(start.tool_input, null, 2)}
              </pre>
            </div>
          )}
          {end?.tool_output != null && (
            <div>
              <span className="text-violet-400 font-semibold uppercase tracking-wide" style={{ fontSize: 10 }}>Output</span>
              <pre className="text-violet-200/70 overflow-x-auto whitespace-pre-wrap break-all max-h-36 overflow-y-auto font-mono mt-0.5">
                {JSON.stringify(end.tool_output, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Node section ──────────────────────────────────────────────────────────────

interface NodeSectionProps {
  stageId: string
  label: string
  icon: string
  status: NodeStatus
  events: StreamEvent[]
  startTime?: string
  endTime?: string
}

function NodeSection({ stageId, label, icon, status, events, startTime, endTime }: NodeSectionProps) {
  const [open, setOpen] = useState(true)

  const durationMs = startTime && endTime
    ? new Date(endTime).getTime() - new Date(startTime).getTime()
    : null

  const llmStarts  = events.filter(e => e.type === 'llm_start'  && e.node === stageId)
  const toolStarts = events.filter(e => e.type === 'tool_start' && e.node === stageId)

  if (status === 'idle') {
    return (
      <div className="rounded-xl border border-slate-800/60 px-3 py-2 mb-2 opacity-30">
        <span className="text-xs text-slate-500 flex items-center gap-1.5">
          <span>{icon}</span>{label}
        </span>
      </div>
    )
  }

  const headerBg =
    status === 'running' ? 'rgba(99,102,241,0.08)' :
    status === 'done'    ? 'rgba(22,163,74,0.06)'  :
    status === 'error'   ? 'rgba(220,38,38,0.08)'  : 'transparent'

  const borderColor =
    status === 'running' ? '#4338ca' :
    status === 'done'    ? '#166534' :
    status === 'error'   ? '#991b1b' : '#1e293b'

  return (
    <div
      className="rounded-xl border mb-2 overflow-hidden fade-in-up"
      style={{ borderColor }}
    >
      <button
        className="w-full flex items-center justify-between px-3 py-2.5 text-left transition-colors"
        style={{ background: headerBg }}
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-2">
          {open
            ? <ChevronDown  className="w-3.5 h-3.5 text-slate-500" />
            : <ChevronRight className="w-3.5 h-3.5 text-slate-500" />
          }
          <span className="text-sm">{icon}</span>
          <span className="text-sm font-medium text-slate-200">{label}</span>
        </div>
        <div className="flex items-center gap-3">
          {durationMs != null && (
            <span className="flex items-center gap-1 text-xs text-slate-500">
              <Clock className="w-3 h-3" /> {(durationMs / 1000).toFixed(2)}s
            </span>
          )}
          <StatusBadge status={status} />
        </div>
      </button>

      {open && (
        <div className="px-3 pb-3 pt-2 border-t" style={{ borderColor, background: 'rgba(8,13,26,0.6)' }}>
          {llmStarts.length === 0 && toolStarts.length === 0 && status !== 'running' && (
            <p className="text-xs text-slate-600 italic">No sub-events recorded.</p>
          )}

          {llmStarts.map((start, i) => {
            const end = events.find(e =>
              e.type === 'llm_end' && e.node === stageId && events.indexOf(e) > events.indexOf(start)
            )
            return <LLMCard key={i} start={start} end={end} />
          })}

          {toolStarts.map((start, i) => {
            const end = events.find(e =>
              e.type === 'tool_end' && e.tool_name === start.tool_name && events.indexOf(e) > events.indexOf(start)
            )
            return <ToolCard key={i} start={start} end={end} />
          })}

          {status === 'running' && (
            <div className="flex items-center gap-2 text-indigo-400 text-xs mt-1">
              <Loader2 className="w-3 h-3 animate-spin" /> Processing…
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ── Main trace panel ──────────────────────────────────────────────────────────

interface Props { run: RunTrace | null }

export default function TracePanel({ run }: Props) {
  if (!run) {
    return (
      <div className="flex flex-col items-center justify-center h-full text-slate-600 gap-3 p-6 text-center">
        <BrainCircuit className="w-10 h-10 opacity-20" />
        <p className="text-sm">Ask a question to see the full agent trace here.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-slate-800 bg-slate-900/60 shrink-0">
        <p className="text-xs text-slate-600 font-mono truncate">{run.run_id}</p>
        <p className="text-sm font-medium text-slate-200 mt-0.5 truncate">{run.question}</p>
        <div className="flex items-center gap-4 mt-1.5 text-xs">
          <span className="text-indigo-400">🤖 {run.llmCallCount} LLM</span>
          <span className="text-violet-400">⚡ {run.toolCallCount} tools</span>
          <span className="text-slate-500">↓{run.totalTokens.input} ↑{run.totalTokens.output} tok</span>
        </div>
      </div>

      {/* Scrollable event list */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {STAGES.map(stage => {
          const status   = (run.nodeStatuses[stage.id] ?? 'idle') as NodeStatus
          const startEvt = run.events.find(e => e.type === 'node_start' && e.node === stage.id)
          const endEvt   = run.events.find(e => e.type === 'node_end'   && e.node === stage.id)
          return (
            <NodeSection
              key={stage.id}
              stageId={stage.id}
              label={stage.label}
              icon={stage.icon}
              status={status}
              events={run.events}
              startTime={startEvt?.timestamp}
              endTime={endEvt?.timestamp}
            />
          )
        })}

        {run.status === 'error' && (
          <div className="mt-2 p-3 bg-red-950/50 border border-red-900/60 rounded-xl text-xs text-red-300">
            <strong>Error:</strong>{' '}
            {run.events.find(e => e.type === 'error')?.error ?? 'Unknown error'}
          </div>
        )}
      </div>
    </div>
  )
}
