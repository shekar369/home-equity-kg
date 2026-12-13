import { useMemo } from 'react'
import {
  ReactFlow, Background, BackgroundVariant, Controls,
  type Node, type Edge, type NodeProps,
  Handle, Position, MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { NodeStatus, RunTrace, StreamEvent } from '../types'

// ── Stage config ──────────────────────────────────────────────────────────────

interface Stage {
  id: string
  label: string
  subtitle: string
  icon: string
  step: number
}

const STAGES: Stage[] = [
  { id: 'classify_intent',          label: 'Intent Classifier', subtitle: 'Understands request type',  icon: '🎯', step: 1 },
  { id: 'plan_query',               label: 'Query Planner',     subtitle: 'Designs MCP tool calls',   icon: '🗺️', step: 2 },
  { id: 'execute',                  label: 'MCP Executor',      subtitle: 'Queries knowledge graph',  icon: '⚡', step: 3 },
  { id: 'synthesize_answer',        label: 'Answer Synthesis',  subtitle: 'Crafts natural response',  icon: '✍️', step: 4 },
  { id: 'generate_recommendations', label: 'Recommendations',   subtitle: 'Suggests next steps',      icon: '💡', step: 5 },
]

// ── Status → visual theme ─────────────────────────────────────────────────────

interface Theme {
  border: string
  bg: string
  headerBg: string
  textPrimary: string
  textMuted: string
  badgeBg: string
  badgeText: string
  divider: string
  handleColor: string
  animClass: string
}

const THEME: Record<NodeStatus, Theme> = {
  idle: {
    border: '#1e293b',
    bg: '#0d1526',
    headerBg: 'transparent',
    textPrimary: '#334155',
    textMuted: '#1e293b',
    badgeBg: '#161f30',
    badgeText: '#334155',
    divider: '#1a2535',
    handleColor: '#1e293b',
    animClass: '',
  },
  running: {
    border: '#6366f1',
    bg: 'linear-gradient(145deg,#1a1740 0%,#0d1526 100%)',
    headerBg: 'rgba(99,102,241,0.08)',
    textPrimary: '#a5b4fc',
    textMuted: '#6366f1',
    badgeBg: '#2e2b6e',
    badgeText: '#c7d2fe',
    divider: 'rgba(99,102,241,0.25)',
    handleColor: '#6366f1',
    animClass: 'node-running',
  },
  done: {
    border: '#16a34a',
    bg: 'linear-gradient(145deg,#071f10 0%,#0d1526 100%)',
    headerBg: 'rgba(22,163,74,0.07)',
    textPrimary: '#4ade80',
    textMuted: '#16a34a',
    badgeBg: '#0a2e14',
    badgeText: '#86efac',
    divider: 'rgba(22,163,74,0.2)',
    handleColor: '#16a34a',
    animClass: 'node-done',
  },
  error: {
    border: '#dc2626',
    bg: 'linear-gradient(145deg,#1f0808 0%,#0d1526 100%)',
    headerBg: 'rgba(220,38,38,0.07)',
    textPrimary: '#fca5a5',
    textMuted: '#dc2626',
    badgeBg: '#3a0a0a',
    badgeText: '#fca5a5',
    divider: 'rgba(220,38,38,0.25)',
    handleColor: '#dc2626',
    animClass: 'node-error',
  },
}

// ── Custom pipeline node ──────────────────────────────────────────────────────

interface PipelineNodeData {
  label: string
  subtitle: string
  icon: string
  step: number
  status: NodeStatus
  llmCalls: number
  toolCalls: number
  durationMs?: number
  [key: string]: unknown
}

function PipelineNode({ data }: NodeProps) {
  const d = data as PipelineNodeData
  const t = THEME[d.status]
  const isRunning = d.status === 'running'
  const isDone    = d.status === 'done'
  const hasStats  = d.llmCalls > 0 || d.toolCalls > 0

  return (
    <div
      className={`w-48 rounded-2xl border-2 overflow-hidden select-none transition-colors duration-700 ${t.animClass}`}
      style={{ borderColor: t.border, background: t.bg }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: t.handleColor, border: `2px solid ${t.handleColor}`, width: 10, height: 10, left: -6 }}
      />

      {/* ── Card header ── */}
      <div className="px-3.5 pt-3 pb-2.5" style={{ background: t.headerBg }}>

        {/* Top row: step badge · icon · status dots */}
        <div className="flex items-center justify-between mb-2">
          <div
            className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
            style={{ background: t.badgeBg, color: t.badgeText }}
          >
            {isDone ? '✓' : d.status === 'error' ? '✗' : d.step}
          </div>

          <span className="text-base leading-none">{d.icon}</span>

          {isRunning ? (
            <div className="flex gap-0.5 items-end h-3">
              {[0, 200, 400].map(delay => (
                <span
                  key={delay}
                  className="w-1 h-1 rounded-full"
                  style={{
                    background: '#818cf8',
                    animation: `dot-bounce 1.2s ease-in-out ${delay}ms infinite`,
                  }}
                />
              ))}
            </div>
          ) : (
            <span
              className="w-2 h-2 rounded-full"
              style={{ background: isDone ? '#16a34a' : d.status === 'error' ? '#dc2626' : '#1a2535' }}
            />
          )}
        </div>

        {/* Label + subtitle */}
        <p className="font-semibold text-xs leading-tight" style={{ color: t.textPrimary }}>
          {d.label}
        </p>
        <p className="text-xs mt-0.5 leading-snug" style={{ color: t.textMuted, opacity: 0.85 }}>
          {d.subtitle}
        </p>
      </div>

      {/* ── Stats strip (running with events, or done) ── */}
      {(isDone || (isRunning && hasStats)) && (
        <div
          className="flex items-center gap-2 px-3.5 py-1.5 text-xs border-t"
          style={{ borderColor: t.divider, color: t.textMuted }}
        >
          {d.llmCalls  > 0 && <span>🤖 {d.llmCalls}</span>}
          {d.toolCalls > 0 && <span>⚡ {d.toolCalls}</span>}
          {isDone && d.durationMs != null && (
            <span className="ml-auto" style={{ opacity: 0.6 }}>
              {(d.durationMs / 1000).toFixed(1)}s
            </span>
          )}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        style={{ background: t.handleColor, border: `2px solid ${t.handleColor}`, width: 10, height: 10, right: -6 }}
      />
    </div>
  )
}

const nodeTypes = { pipelineNode: PipelineNode }

// ── Helpers ───────────────────────────────────────────────────────────────────

function computeNodeStats(nodeId: string, events: StreamEvent[]) {
  const nodeEvents = events.filter(e => e.node === nodeId)
  const startEvt   = events.find(e => e.type === 'node_start' && e.node === nodeId)
  const endEvt     = events.find(e => e.type === 'node_end'   && e.node === nodeId)
  return {
    llmCalls:   nodeEvents.filter(e => e.type === 'llm_start').length,
    toolCalls:  nodeEvents.filter(e => e.type === 'tool_start').length,
    durationMs: startEvt && endEvt
      ? new Date(endEvt.timestamp).getTime() - new Date(startEvt.timestamp).getTime()
      : undefined,
  }
}

function buildEdge(srcId: string, tgtId: string, src: NodeStatus, tgt: NodeStatus): Edge {
  const flowing = src === 'done' && tgt === 'running'
  const complete = src === 'done' && tgt === 'done'
  const activated = src === 'done'

  if (complete) {
    return {
      id: `e-${srcId}`, source: srcId, target: tgtId, animated: false,
      style: { stroke: '#16a34a', strokeWidth: 2.5 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#16a34a', width: 18, height: 18 },
    }
  }
  if (flowing || activated) {
    return {
      id: `e-${srcId}`, source: srcId, target: tgtId, animated: true,
      style: { stroke: '#6366f1', strokeWidth: 2.5 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1', width: 18, height: 18 },
    }
  }
  return {
    id: `e-${srcId}`, source: srcId, target: tgtId, animated: false,
    style: { stroke: '#1e293b', strokeWidth: 1.5, strokeDasharray: '5 4' },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#1e293b', width: 12, height: 12 },
  }
}

// ── Empty state overlay ───────────────────────────────────────────────────────

function EmptyOverlay() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
      <div className="text-center space-y-2 opacity-30">
        <div className="text-5xl">🔭</div>
        <p className="text-slate-400 text-sm font-medium">Ask a question to watch the pipeline run</p>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props { run: RunTrace | null }

export default function PipelineDiagram({ run }: Props) {
  const nodeStatuses = run?.nodeStatuses ?? {}
  const events       = run?.events ?? []
  const hasActivity  = run !== null

  const nodes: Node[] = useMemo(() =>
    STAGES.map((stage, i) => {
      const status = (nodeStatuses[stage.id] as NodeStatus) ?? 'idle'
      const stats  = computeNodeStats(stage.id, events)
      return {
        id: stage.id,
        type: 'pipelineNode',
        position: { x: 50 + i * 232, y: 100 },
        data: { label: stage.label, subtitle: stage.subtitle, icon: stage.icon, step: stage.step, status, ...stats },
        draggable: false,
        selectable: false,
      }
    }),
    [nodeStatuses, events]
  )

  const edges: Edge[] = useMemo(() =>
    STAGES.slice(0, -1).map((stage, i) => {
      const src = (nodeStatuses[stage.id] as NodeStatus)         ?? 'idle'
      const tgt = (nodeStatuses[STAGES[i + 1].id] as NodeStatus) ?? 'idle'
      return buildEdge(stage.id, STAGES[i + 1].id, src, tgt)
    }),
    [nodeStatuses]
  )

  return (
    <div className="relative w-full h-full" style={{ background: '#080d1a' }}>
      {!hasActivity && <EmptyOverlay />}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.28 }}
        proOptions={{ hideAttribution: true }}
        panOnDrag={false}
        zoomOnScroll={false}
        preventScrolling={false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        <Background
          color="#111827"
          gap={28}
          size={1.2}
          variant={BackgroundVariant.Dots}
        />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
