export type NodeStatus = 'idle' | 'running' | 'done' | 'error'

export interface StreamEvent {
  type: 'run_start' | 'node_start' | 'node_end' | 'llm_start' | 'llm_end' | 'tool_start' | 'tool_end' | 'run_end' | 'error'
  run_id: string
  timestamp: string
  question?: string
  node?: string
  model?: string
  tokens?: { input: number; output: number }
  tool_name?: string
  tool_input?: unknown
  tool_output?: unknown
  output?: unknown
  prompt_preview?: unknown
  error?: string
}

export interface RunTrace {
  run_id: string
  question: string
  start_time: string
  end_time?: string
  status: 'running' | 'done' | 'error'
  events: StreamEvent[]
  nodeStatuses: Record<string, NodeStatus>
  totalTokens: { input: number; output: number }
  toolCallCount: number
  llmCallCount: number
}

export interface AgentConfig {
  name: string
  streamUrl: string   // e.g. http://localhost:8001/stream
  queryUrl: string    // e.g. http://localhost:8001/query (for display only)
}
