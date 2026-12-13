import { useEffect, useRef, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, GitBranch } from 'lucide-react'
import mermaid from 'mermaid'
import type { RunTrace, StreamEvent } from '../types'
import { getHistory } from '../lib/storage'

mermaid.initialize({
  startOnLoad: false,
  theme: 'dark',
  flowchart: { useMaxWidth: false, curve: 'basis' },
  themeVariables: {
    darkMode: true,
    background: '#080d1a',
    mainBkg: '#111827',
    nodeBorder: '#374151',
    primaryColor: '#1e293b',
    primaryTextColor: '#e2e8f0',
    primaryBorderColor: '#374151',
    lineColor: '#6366f1',
    secondaryColor: '#1e293b',
    tertiaryColor: '#0d1526',
    tertiaryTextColor: '#94a3b8',
    edgeLabelBackground: '#111827',
    clusterBkg: '#0d1526',
    clusterBorder: '#1e293b',
    titleColor: '#94a3b8',
    fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
    fontSize: '13px',
  },
})

const STAGES = [
  { id: 'classify_intent',          label: 'Intent Classifier', icon: '🎯', step: 1 },
  { id: 'plan_query',               label: 'Query Planner',     icon: '🗺',  step: 2 },
  { id: 'execute',                  label: 'MCP Executor',      icon: '⚡', step: 3 },
  { id: 'synthesize_answer',        label: 'Answer Synthesis',  icon: '✍',  step: 4 },
  { id: 'generate_recommendations', label: 'Recommendations',   icon: '💡', step: 5 },
]

function sanitize(s: string): string {
  return (s ?? '')
    .replace(/["""''`]/g, '')
    .replace(/[[\]{}<>()]/g, '')
    .replace(/\n/g, ' ')
    .replace(/:/g, '-')
    .replace(/#/g, '')
    .trim()
    .slice(0, 55)
}

function buildChart(run: RunTrace): string {
  const events = run.events
  const lines: string[] = [
    'flowchart TD',
    '    classDef llmNode  fill:#1e1b4b,stroke:#6366f1,color:#a5b4fc,rx:6',
    '    classDef toolNode fill:#2e1065,stroke:#7c3aed,color:#c4b5fd,rx:6',
    '    classDef termNode fill:#064e3b,stroke:#10b981,color:#6ee7b7',
    '',
    `    Q(["❓ ${sanitize(run.question)}"]):::termNode`,
    '',
  ]

  const ranStageIds: string[] = []

  for (const stage of STAGES) {
    const startEv = events.find(e => e.type === 'node_start' && e.node === stage.id)
    if (!startEv) continue

    const endEv = events.find(e => e.type === 'node_end' && e.node === stage.id)
    const durationMs =
      startEv && endEv
        ? new Date(endEv.timestamp).getTime() - new Date(startEv.timestamp).getTime()
        : null
    const dur = durationMs != null ? ` · ${(durationMs / 1000).toFixed(1)}s` : ''

    const llmStarts  = events.filter(e => e.type === 'llm_start'  && e.node === stage.id)
    const toolStarts = events.filter(e => e.type === 'tool_start' && e.node === stage.id)

    lines.push(`    subgraph ${stage.id}["${stage.icon} ${stage.step}. ${stage.label}${dur}"]`)

    if (llmStarts.length === 0 && toolStarts.length === 0) {
      lines.push(`        ${stage.id}_ph["processing..."]`)
    }

    llmStarts.forEach((s, i) => {
      const endEvt = events.find(
        (e): e is StreamEvent =>
          e.type === 'llm_end' &&
          e.node === stage.id &&
          events.indexOf(e) > events.indexOf(s),
      )
      const model = sanitize(s.model ?? 'LLM')
      const tokens =
        endEvt?.tokens ? ` · ${endEvt.tokens.input}↓ ${endEvt.tokens.output}↑ tok` : ''
      lines.push(
        `        ${stage.id}_llm${i}["🤖 ${model}${tokens}"]:::llmNode`,
      )
      if (i > 0) lines.push(`        ${stage.id}_llm${i - 1} --> ${stage.id}_llm${i}`)
    })

    toolStarts.forEach((s, i) => {
      const name = sanitize(s.tool_name ?? 'tool')
      lines.push(`        ${stage.id}_tool${i}["🔧 ${name}"]:::toolNode`)
      if (i > 0) lines.push(`        ${stage.id}_tool${i - 1} --> ${stage.id}_tool${i}`)
    })

    lines.push('    end')
    lines.push('')
    ranStageIds.push(stage.id)
  }

  const totalMs =
    run.end_time
      ? new Date(run.end_time).getTime() - new Date(run.start_time).getTime()
      : null
  const totalStr = totalMs != null ? ` · ${(totalMs / 1000).toFixed(1)}s` : ''
  lines.push(
    `    A(["✅ Done${totalStr}  🤖${run.llmCallCount}  ⚡${run.toolCallCount}"]):::termNode`,
  )

  if (ranStageIds.length > 0) {
    lines.push('')
    lines.push(`    Q --> ${ranStageIds[0]}`)
    for (let i = 0; i < ranStageIds.length - 1; i++) {
      lines.push(`    ${ranStageIds[i]} --> ${ranStageIds[i + 1]}`)
    }
    lines.push(`    ${ranStageIds[ranStageIds.length - 1]} --> A`)
  }

  return lines.join('\n')
}

let _mmdSeq = 0

export default function FlowPage() {
  const { runId } = useParams<{ runId: string }>()
  const navigate = useNavigate()
  const diagramRef = useRef<HTMLDivElement>(null)
  const [error, setError]     = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  const run = getHistory().find(r => r.run_id === runId)

  useEffect(() => {
    if (!run || !diagramRef.current) return
    setError(null)
    setLoading(true)

    const chart = buildChart(run)
    const id = `mmd${++_mmdSeq}`

    mermaid
      .render(id, chart)
      .then(({ svg }) => {
        if (!diagramRef.current) return
        diagramRef.current.innerHTML = svg
        const svgEl = diagramRef.current.querySelector('svg')
        if (svgEl) {
          svgEl.style.maxWidth = '100%'
          svgEl.style.height = 'auto'
          svgEl.removeAttribute('height')
        }
        setLoading(false)
      })
      .catch(err => {
        setError(String(err))
        setLoading(false)
        console.error('Mermaid render error:', err, '\n\nChart:\n' + chart)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run?.run_id])

  if (!run) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: '#080d1a' }}>
        <div className="text-slate-500 text-center">
          <GitBranch className="w-10 h-10 mx-auto mb-3 opacity-20" />
          <p className="text-sm">Run not found in history.</p>
          <button
            onClick={() => navigate('/history')}
            className="mt-4 text-indigo-400 hover:text-indigo-300 text-sm"
          >
            ← Back to history
          </button>
        </div>
      </div>
    )
  }

  const totalMs = run.end_time
    ? new Date(run.end_time).getTime() - new Date(run.start_time).getTime()
    : null

  return (
    <div className="min-h-screen flex flex-col" style={{ background: '#080d1a' }}>
      {/* Header */}
      <header
        className="flex items-center gap-3 px-5 py-3 border-b shrink-0"
        style={{ background: '#0d1526', borderColor: '#1a2535' }}
      >
        <button
          onClick={() => navigate('/history')}
          className="text-slate-500 hover:text-slate-200 p-1 rounded-lg transition-colors"
          title="Back to history"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>
        <GitBranch className="w-4 h-4 text-indigo-400 shrink-0" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium text-slate-200 truncate">{run.question}</p>
          <p className="text-xs text-slate-600 font-mono">{run.run_id}</p>
        </div>
        <div className="flex items-center gap-4 text-xs shrink-0">
          <span className="text-indigo-400">🤖 {run.llmCallCount} LLM</span>
          <span className="text-violet-400">⚡ {run.toolCallCount} tools</span>
          <span className="text-slate-500">↓{run.totalTokens.input} ↑{run.totalTokens.output} tok</span>
          {totalMs != null && (
            <span className="text-slate-500">⏱ {(totalMs / 1000).toFixed(1)}s</span>
          )}
        </div>
      </header>

      {/* Diagram area */}
      <div className="flex-1 overflow-auto">
        <div className="max-w-5xl mx-auto px-6 py-6">
          <p className="text-xs text-slate-600 uppercase tracking-widest mb-5 font-semibold flex items-center gap-2">
            <GitBranch className="w-3.5 h-3.5" />
            End-to-End Pipeline Flow
          </p>

          {loading && !error && (
            <div className="flex items-center justify-center py-20 text-slate-600 text-sm">
              <span className="animate-pulse">Rendering diagram…</span>
            </div>
          )}

          {error && (
            <div className="text-red-400 text-sm bg-red-950/30 border border-red-900/40 rounded-xl p-4">
              <p className="font-semibold mb-2">Diagram render error</p>
              <pre className="text-xs overflow-auto text-red-300 whitespace-pre-wrap">{error}</pre>
            </div>
          )}

          <div
            ref={diagramRef}
            className={`flex justify-center transition-opacity duration-500 ${loading && !error ? 'opacity-0' : 'opacity-100'}`}
          />
        </div>
      </div>
    </div>
  )
}
