import { useMemo } from 'react'
import {
  ReactFlow, Background, BackgroundVariant, Controls,
  type Node, type Edge, type NodeProps,
  Handle, Position, MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { NodeStatus, RunTrace, StreamEvent } from '../types'

// ── Stage config ──────────────────────────────────────────────────────────────

const STAGES = [
  { id: 'classify_intent',          label: 'Intent Classifier', subtitle: 'Understands request type',  icon: '🎯', step: 1 },
  { id: 'plan_query',               label: 'Query Planner',     subtitle: 'Designs MCP tool calls',   icon: '🗺️', step: 2 },
  { id: 'execute',                  label: 'MCP Executor',      subtitle: 'Queries knowledge graph',  icon: '⚡', step: 3 },
  { id: 'synthesize_answer',        label: 'Answer Synthesis',  subtitle: 'Crafts natural response',  icon: '✍️', step: 4 },
  { id: 'generate_recommendations', label: 'Recommendations',   subtitle: 'Suggests next steps',      icon: '💡', step: 5 },
]

// ── Status → border style (node bg never changes — only the border glows) ────

const STATUS_BORDER: Record<NodeStatus, { color: string; animClass: string }> = {
  idle:    { color: '#1e293b', animClass: '' },
  running: { color: '#6366f1', animClass: 'node-running' },
  done:    { color: '#10b981', animClass: 'node-done' },
  error:   { color: '#ef4444', animClass: 'node-error' },
}

const STATUS_DOT: Record<NodeStatus, string> = {
  idle:    '#1e293b',
  running: '#818cf8',
  done:    '#10b981',
  error:   '#ef4444',
}

// ── Custom node — FIXED height: stats strip always rendered ───────────────────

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
  const d   = data as PipelineNodeData
  const bdr = STATUS_BORDER[d.status]
  const isRunning = d.status === 'running'
  const isDone    = d.status === 'done'
  const hasStats  = isDone || (isRunning && (d.llmCalls > 0 || d.toolCalls > 0))

  return (
    <div
      className={`w-48 rounded-2xl border-2 overflow-hidden select-none ${bdr.animClass}`}
      style={{ borderColor: bdr.color, background: '#111827' }}
    >
      <Handle
        type="target"
        position={Position.Left}
        style={{ background: bdr.color, border: `2px solid ${bdr.color}`, width: 10, height: 10, left: -6 }}
      />

      {/* ── Main body ── */}
      <div className="px-3.5 pt-3 pb-2">

        {/* Row: step badge · icon · status indicator */}
        <div className="flex items-center justify-between mb-2">
          <div
            className="w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0"
            style={{
              background: isDone ? '#064e3b' : '#1e293b',
              color: isDone ? '#6ee7b7' : '#475569',
            }}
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
              className="w-2 h-2 rounded-full flex-shrink-0"
              style={{ background: STATUS_DOT[d.status] }}
            />
          )}
        </div>

        <p className="font-semibold text-xs text-slate-200 leading-tight">{d.label}</p>
        <p className="text-xs text-slate-500 mt-0.5 leading-snug">{d.subtitle}</p>
      </div>

      {/* ── Stats strip — ALWAYS rendered at fixed height to prevent layout shift ── */}
      <div className="flex items-center gap-2 px-3.5 py-1.5 text-xs border-t border-slate-800">
        {hasStats ? (
          <>
            {d.llmCalls  > 0 && <span className="text-indigo-400">🤖 {d.llmCalls}</span>}
            {d.toolCalls > 0 && <span className="text-violet-400">⚡ {d.toolCalls}</span>}
            {isDone && d.durationMs != null && (
              <span className="ml-auto text-slate-600">
                {(d.durationMs / 1000).toFixed(1)}s
              </span>
            )}
          </>
        ) : (
          /* invisible placeholder — keeps row height identical to when stats show */
          <span className="invisible text-xs select-none">0</span>
        )}
      </div>

      <Handle
        type="source"
        position={Position.Right}
        style={{ background: bdr.color, border: `2px solid ${bdr.color}`, width: 10, height: 10, right: -6 }}
      />
    </div>
  )
}

const nodeTypes = { pipelineNode: PipelineNode }

// ── Helpers ───────────────────────────────────────────────────────────────────

function computeNodeStats(nodeId: string, events: StreamEvent[]) {
  const ne      = events.filter(e => e.node === nodeId)
  const startEv = events.find(e => e.type === 'node_start' && e.node === nodeId)
  const endEv   = events.find(e => e.type === 'node_end'   && e.node === nodeId)
  return {
    llmCalls:   ne.filter(e => e.type === 'llm_start').length,
    toolCalls:  ne.filter(e => e.type === 'tool_start').length,
    durationMs: startEv && endEv
      ? new Date(endEv.timestamp).getTime() - new Date(startEv.timestamp).getTime()
      : undefined,
  }
}

function buildEdge(srcId: string, tgtId: string, src: NodeStatus, tgt: NodeStatus): Edge {
  if (src === 'done' && tgt === 'done') {
    return {
      id: `e-${srcId}`, source: srcId, target: tgtId, animated: false,
      style: { stroke: '#10b981', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#10b981', width: 16, height: 16 },
    }
  }
  if (src === 'done') {
    return {
      id: `e-${srcId}`, source: srcId, target: tgtId, animated: true,
      style: { stroke: '#6366f1', strokeWidth: 2 },
      markerEnd: { type: MarkerType.ArrowClosed, color: '#6366f1', width: 16, height: 16 },
    }
  }
  return {
    id: `e-${srcId}`, source: srcId, target: tgtId, animated: false,
    style: { stroke: '#1e293b', strokeWidth: 1.5, strokeDasharray: '5 4' },
    markerEnd: { type: MarkerType.ArrowClosed, color: '#1e293b', width: 12, height: 12 },
  }
}

// ── Empty state ───────────────────────────────────────────────────────────────

function EmptyOverlay() {
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-10">
      <div className="text-center space-y-2 opacity-25">
        <div className="text-5xl">🔭</div>
        <p className="text-slate-400 text-sm">Ask a question to watch the pipeline run</p>
      </div>
    </div>
  )
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props { run: RunTrace | null }

export default function PipelineDiagram({ run }: Props) {
  const nodeStatuses = run?.nodeStatuses ?? {}
  const events       = run?.events       ?? []

  const nodes: Node[] = useMemo(() =>
    STAGES.map((stage, i) => {
      const status = (nodeStatuses[stage.id] as NodeStatus) ?? 'idle'
      const stats  = computeNodeStats(stage.id, events)
      return {
        id: stage.id,
        type: 'pipelineNode',
        position: { x: 50 + i * 220, y: 90 },
        data: { ...stage, status, ...stats },
        draggable: false,
        selectable: false,
      }
    }),
    // events included so llmCalls/toolCalls update live
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [nodeStatuses, events.length]
  )

  const edges: Edge[] = useMemo(() =>
    STAGES.slice(0, -1).map((stage, i) => {
      const src = (nodeStatuses[stage.id]              as NodeStatus) ?? 'idle'
      const tgt = (nodeStatuses[STAGES[i + 1].id]     as NodeStatus) ?? 'idle'
      return buildEdge(stage.id, STAGES[i + 1].id, src, tgt)
    }),
    [nodeStatuses]
  )

  return (
    <div className="relative w-full h-full" style={{ background: '#080d1a' }}>
      {!run && <EmptyOverlay />}
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.25, minZoom: 0.3, maxZoom: 1 }}
        minZoom={0.3}
        maxZoom={1.2}
        proOptions={{ hideAttribution: true }}
        panOnDrag={false}
        zoomOnScroll={false}
        preventScrolling={false}
        nodesDraggable={false}
        nodesConnectable={false}
        elementsSelectable={false}
      >
        <Background color="#111827" gap={28} size={1} variant={BackgroundVariant.Dots} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
