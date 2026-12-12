import { useMemo } from 'react'
import {
  ReactFlow, Background, Controls, type Node, type Edge,
  type NodeProps, Handle, Position, MarkerType,
} from '@xyflow/react'
import '@xyflow/react/dist/style.css'
import type { NodeStatus, RunTrace, StreamEvent } from '../types'

// ── Node type definitions ─────────────────────────────────────────────────────

interface PipelineNodeData {
  label: string
  subtitle: string
  status: NodeStatus
  llmCalls: number
  toolCalls: number
  durationMs?: number
  [key: string]: unknown
}

const STATUS_STYLES: Record<NodeStatus, string> = {
  idle:    'border-gray-200 bg-white text-gray-500',
  running: 'border-blue-400 bg-blue-50 text-blue-700 node-running',
  done:    'border-green-400 bg-green-50 text-green-700',
  error:   'border-red-400 bg-red-50 text-red-700',
}

const STATUS_DOT: Record<NodeStatus, string> = {
  idle:    'bg-gray-300',
  running: 'bg-blue-500 animate-pulse',
  done:    'bg-green-500',
  error:   'bg-red-500',
}

const STATUS_LABEL: Record<NodeStatus, string> = {
  idle: 'Idle', running: 'Running…', done: 'Done', error: 'Error',
}

function PipelineNode({ data }: NodeProps) {
  const d = data as PipelineNodeData
  return (
    <div className={`w-48 rounded-xl border-2 p-3 shadow-sm transition-all duration-300 ${STATUS_STYLES[d.status]}`}>
      <Handle type="target" position={Position.Left} className="!bg-gray-400 !w-2 !h-2" />

      <div className="flex items-center justify-between mb-1">
        <span className="font-semibold text-sm leading-tight">{d.label}</span>
        <span className={`w-2.5 h-2.5 rounded-full flex-shrink-0 ${STATUS_DOT[d.status]}`} />
      </div>
      <p className="text-xs opacity-70 mb-2">{d.subtitle}</p>

      <div className="text-xs opacity-80 flex items-center gap-2">
        <span>{STATUS_LABEL[d.status]}</span>
        {d.status === 'done' && (
          <>
            {d.llmCalls > 0 && <span className="text-blue-600">🤖 {d.llmCalls}</span>}
            {d.toolCalls > 0 && <span className="text-purple-600">🔧 {d.toolCalls}</span>}
            {d.durationMs != null && (
              <span className="text-gray-500">{(d.durationMs / 1000).toFixed(1)}s</span>
            )}
          </>
        )}
      </div>

      <Handle type="source" position={Position.Right} className="!bg-gray-400 !w-2 !h-2" />
    </div>
  )
}

const nodeTypes = { pipelineNode: PipelineNode }

// ── Stage config ──────────────────────────────────────────────────────────────

const STAGES = [
  { id: 'classify_intent',          label: 'Intent Classifier', subtitle: 'Classifies question intent' },
  { id: 'plan_query',               label: 'Query Planner',     subtitle: 'Plans MCP tool calls' },
  { id: 'execute',                  label: 'MCP Executor',      subtitle: 'Runs graph queries' },
  { id: 'synthesize_answer',        label: 'Answer Synthesis',  subtitle: 'Generates response' },
  { id: 'generate_recommendations', label: 'Recommendations',   subtitle: 'Suggests follow-ups' },
]

// ── Helpers ───────────────────────────────────────────────────────────────────

function computeNodeStats(nodeId: string, events: StreamEvent[]) {
  const nodeEvents = events.filter(e => e.node === nodeId)
  const startEvt = events.find(e => e.type === 'node_start' && e.node === nodeId)
  const endEvt   = events.find(e => e.type === 'node_end'   && e.node === nodeId)
  const llmCalls  = nodeEvents.filter(e => e.type === 'llm_start').length
  const toolCalls = nodeEvents.filter(e => e.type === 'tool_start').length
  const durationMs = startEvt && endEvt
    ? new Date(endEvt.timestamp).getTime() - new Date(startEvt.timestamp).getTime()
    : undefined
  return { llmCalls, toolCalls, durationMs }
}

function edgeStyle(srcStatus: NodeStatus, tgtStatus: NodeStatus): Partial<Edge> {
  if (srcStatus === 'done' && tgtStatus !== 'idle') {
    return { animated: true, style: { stroke: '#22c55e', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#22c55e' } }
  }
  if (srcStatus === 'done') {
    return { style: { stroke: '#86efac', strokeWidth: 2 }, markerEnd: { type: MarkerType.ArrowClosed, color: '#86efac' } }
  }
  return { style: { stroke: '#d1d5db', strokeWidth: 2, strokeDasharray: '5 3' }, markerEnd: { type: MarkerType.ArrowClosed, color: '#d1d5db' } }
}

// ── Main component ────────────────────────────────────────────────────────────

interface Props { run: RunTrace | null }

export default function PipelineDiagram({ run }: Props) {
  const nodeStatuses = run?.nodeStatuses ?? {}
  const events = run?.events ?? []

  const nodes: Node[] = useMemo(() =>
    STAGES.map((stage, i) => {
      const status: NodeStatus = (nodeStatuses[stage.id] as NodeStatus) ?? 'idle'
      const stats = computeNodeStats(stage.id, events)
      return {
        id: stage.id,
        type: 'pipelineNode',
        position: { x: 50 + i * 220, y: 120 },
        data: { label: stage.label, subtitle: stage.subtitle, status, ...stats },
        draggable: false,
        selectable: false,
      }
    }),
    [nodeStatuses, events]
  )

  const edges: Edge[] = useMemo(() =>
    STAGES.slice(0, -1).map((stage, i) => {
      const src = (nodeStatuses[stage.id] as NodeStatus) ?? 'idle'
      const tgt = (nodeStatuses[STAGES[i + 1].id] as NodeStatus) ?? 'idle'
      return {
        id: `e-${stage.id}`,
        source: stage.id,
        target: STAGES[i + 1].id,
        ...edgeStyle(src, tgt),
      }
    }),
    [nodeStatuses]
  )

  return (
    <div className="w-full h-full">
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        proOptions={{ hideAttribution: true }}
        panOnDrag={false}
        zoomOnScroll={false}
        preventScrolling={false}
      >
        <Background color="#f1f5f9" gap={20} />
        <Controls showInteractive={false} />
      </ReactFlow>
    </div>
  )
}
