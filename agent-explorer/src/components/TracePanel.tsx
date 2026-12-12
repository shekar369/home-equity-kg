import { useState } from 'react'
import { ChevronDown, ChevronRight, Brain, Wrench, CheckCircle2, Loader2, AlertCircle, Clock } from 'lucide-react'
import type { RunTrace, StreamEvent, NodeStatus } from '../types'

// ── Stage order ───────────────────────────────────────────────────────────────

const STAGES = [
  { id: 'classify_intent',          label: 'Intent Classifier' },
  { id: 'plan_query',               label: 'Query Planner' },
  { id: 'execute',                  label: 'MCP Executor' },
  { id: 'synthesize_answer',        label: 'Answer Synthesis' },
  { id: 'generate_recommendations', label: 'Recommendations' },
]

// ── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status }: { status: NodeStatus }) {
  if (status === 'running') return (
    <span className="flex items-center gap-1 text-blue-600 text-xs font-medium">
      <Loader2 className="w-3 h-3 animate-spin" /> Running
    </span>
  )
  if (status === 'done') return (
    <span className="flex items-center gap-1 text-green-600 text-xs font-medium">
      <CheckCircle2 className="w-3 h-3" /> Done
    </span>
  )
  if (status === 'error') return (
    <span className="flex items-center gap-1 text-red-600 text-xs font-medium">
      <AlertCircle className="w-3 h-3" /> Error
    </span>
  )
  return <span className="text-gray-400 text-xs">Idle</span>
}

// ── LLM event card ────────────────────────────────────────────────────────────

function LLMCard({ start, end }: { start: StreamEvent; end?: StreamEvent }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-blue-100 rounded-lg bg-blue-50 text-xs mb-1">
      <button
        className="w-full flex items-center justify-between px-3 py-2 text-left"
        onClick={() => setOpen(o => !o)}
      >
        <span className="flex items-center gap-2 text-blue-700 font-medium">
          <Brain className="w-3.5 h-3.5" />
          {start.model ?? 'LLM'}
          {end?.tokens && (
            <span className="text-blue-500 font-normal">
              {end.tokens.input}↓ {end.tokens.output}↑ tokens
            </span>
          )}
        </span>
        {open ? <ChevronDown className="w-3 h-3 text-blue-500" /> : <ChevronRight className="w-3 h-3 text-blue-500" />}
      </button>
      {open && start.prompt_preview && (
        <pre className="px-3 pb-2 text-blue-800 overflow-x-auto whitespace-pre-wrap break-all max-h-40 overflow-y-auto">
          {JSON.stringify(start.prompt_preview, null, 2)}
        </pre>
      )}
    </div>
  )
}

// ── Tool event card ───────────────────────────────────────────────────────────

function ToolCard({ start, end }: { start: StreamEvent; end?: StreamEvent }) {
  const [open, setOpen] = useState(false)
  return (
    <div className="border border-purple-100 rounded-lg bg-purple-50 text-xs mb-1">
      <button
        className="w-full flex items-center justify-between px-3 py-2 text-left"
        onClick={() => setOpen(o => !o)}
      >
        <span className="flex items-center gap-2 text-purple-700 font-medium">
          <Wrench className="w-3.5 h-3.5" />
          {start.tool_name ?? 'tool'}
        </span>
        {open ? <ChevronDown className="w-3 h-3 text-purple-500" /> : <ChevronRight className="w-3 h-3 text-purple-500" />}
      </button>
      {open && (
        <div className="px-3 pb-2 space-y-1">
          {start.tool_input != null && (
            <div>
              <span className="text-purple-600 font-semibold">Input:</span>
              <pre className="text-purple-800 overflow-x-auto whitespace-pre-wrap break-all max-h-28 overflow-y-auto">
                {JSON.stringify(start.tool_input, null, 2)}
              </pre>
            </div>
          )}
          {end?.tool_output != null && (
            <div>
              <span className="text-purple-600 font-semibold">Output:</span>
              <pre className="text-purple-800 overflow-x-auto whitespace-pre-wrap break-all max-h-36 overflow-y-auto">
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
  status: NodeStatus
  events: StreamEvent[]
  startTime?: string
  endTime?: string
}

function NodeSection({ stageId, label, status, events, startTime, endTime }: NodeSectionProps) {
  const [open, setOpen] = useState(true)
  const durationMs = startTime && endTime
    ? new Date(endTime).getTime() - new Date(startTime).getTime()
    : null

  const llmStarts = events.filter(e => e.type === 'llm_start' && e.node === stageId)
  const toolStarts = events.filter(e => e.type === 'tool_start' && e.node === stageId)

  if (status === 'idle') {
    return (
      <div className="border border-gray-100 rounded-lg px-3 py-2 mb-2 bg-gray-50 opacity-50">
        <span className="text-xs text-gray-400">{label}</span>
      </div>
    )
  }

  return (
    <div className="border border-gray-200 rounded-lg mb-2 overflow-hidden">
      <button
        className="w-full flex items-center justify-between px-3 py-2.5 bg-white hover:bg-gray-50"
        onClick={() => setOpen(o => !o)}
      >
        <div className="flex items-center gap-2">
          {open ? <ChevronDown className="w-3.5 h-3.5 text-gray-400" /> : <ChevronRight className="w-3.5 h-3.5 text-gray-400" />}
          <span className="text-sm font-medium text-gray-800">{label}</span>
        </div>
        <div className="flex items-center gap-3">
          {durationMs != null && (
            <span className="flex items-center gap-1 text-xs text-gray-400">
              <Clock className="w-3 h-3" /> {(durationMs / 1000).toFixed(2)}s
            </span>
          )}
          <StatusBadge status={status} />
        </div>
      </button>

      {open && (
        <div className="px-3 pb-3 pt-1 bg-gray-50 border-t border-gray-100">
          {llmStarts.length === 0 && toolStarts.length === 0 && status !== 'running' && (
            <p className="text-xs text-gray-400 italic">No sub-events recorded.</p>
          )}

          {llmStarts.map((start, i) => {
            const end = events.find(e => e.type === 'llm_end' && e.node === stageId && events.indexOf(e) > events.indexOf(start))
            return <LLMCard key={i} start={start} end={end} />
          })}

          {toolStarts.map((start, i) => {
            const end = events.find(e => e.type === 'tool_end' && e.tool_name === start.tool_name && events.indexOf(e) > events.indexOf(start))
            return <ToolCard key={i} start={start} end={end} />
          })}

          {status === 'running' && (
            <div className="flex items-center gap-2 text-blue-500 text-xs mt-1">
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
      <div className="flex flex-col items-center justify-center h-full text-gray-400 gap-2 p-6 text-center">
        <Brain className="w-10 h-10 opacity-30" />
        <p className="text-sm">Ask a question to see the agent trace here.</p>
      </div>
    )
  }

  return (
    <div className="flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200 bg-white shrink-0">
        <p className="text-xs text-gray-500 font-mono truncate">{run.run_id}</p>
        <p className="text-sm font-medium text-gray-800 mt-0.5 truncate">{run.question}</p>
        <div className="flex items-center gap-4 mt-1.5 text-xs text-gray-500">
          <span>🤖 {run.llmCallCount} LLM calls</span>
          <span>🔧 {run.toolCallCount} tool calls</span>
          <span>↓{run.totalTokens.input} ↑{run.totalTokens.output} tokens</span>
        </div>
      </div>

      {/* Scrollable event list */}
      <div className="flex-1 overflow-y-auto px-3 py-3">
        {STAGES.map(stage => {
          const status = (run.nodeStatuses[stage.id] ?? 'idle') as Parameters<typeof NodeSection>[0]['status']
          const startEvt = run.events.find(e => e.type === 'node_start' && e.node === stage.id)
          const endEvt   = run.events.find(e => e.type === 'node_end'   && e.node === stage.id)
          return (
            <NodeSection
              key={stage.id}
              stageId={stage.id}
              label={stage.label}
              status={status}
              events={run.events}
              startTime={startEvt?.timestamp}
              endTime={endEvt?.timestamp}
            />
          )
        })}

        {run.status === 'error' && (
          <div className="mt-2 p-3 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
            <strong>Error:</strong>{' '}
            {run.events.find(e => e.type === 'error')?.error ?? 'Unknown error'}
          </div>
        )}
      </div>
    </div>
  )
}
