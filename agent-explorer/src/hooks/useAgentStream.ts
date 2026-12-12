import { useCallback, useRef, useState } from 'react'
import type { RunTrace, StreamEvent } from '../types'
import { appendToHistory } from '../lib/storage'

const PIPELINE_NODES = [
  'classify_intent', 'plan_query', 'execute',
  'synthesize_answer', 'generate_recommendations',
]

function makeInitialRun(runId: string, question: string): RunTrace {
  return {
    run_id: runId,
    question,
    start_time: new Date().toISOString(),
    status: 'running',
    events: [],
    nodeStatuses: Object.fromEntries(PIPELINE_NODES.map(n => [n, 'idle'])),
    totalTokens: { input: 0, output: 0 },
    toolCallCount: 0,
    llmCallCount: 0,
  }
}

export function useAgentStream() {
  const [currentRun, setCurrentRun] = useState<RunTrace | null>(null)
  const [isStreaming, setIsStreaming] = useState(false)
  const abortRef = useRef<AbortController | null>(null)

  const applyEvent = useCallback((event: StreamEvent) => {
    setCurrentRun(prev => {
      if (!prev) return prev
      const next: RunTrace = { ...prev, events: [...prev.events, event] }

      switch (event.type) {
        case 'node_start':
          if (event.node) {
            next.nodeStatuses = { ...next.nodeStatuses, [event.node]: 'running' }
          }
          break

        case 'node_end':
          if (event.node) {
            next.nodeStatuses = { ...next.nodeStatuses, [event.node]: 'done' }
          }
          break

        case 'llm_start':
          next.llmCallCount = prev.llmCallCount + 1
          break

        case 'llm_end':
          if (event.tokens) {
            next.totalTokens = {
              input: prev.totalTokens.input + (event.tokens.input ?? 0),
              output: prev.totalTokens.output + (event.tokens.output ?? 0),
            }
          }
          break

        case 'tool_start':
          next.toolCallCount = prev.toolCallCount + 1
          break

        case 'run_end':
          next.status = 'done'
          next.end_time = event.timestamp
          break

        case 'error':
          next.status = 'error'
          next.end_time = event.timestamp
          // mark any still-running nodes as error
          next.nodeStatuses = Object.fromEntries(
            Object.entries(next.nodeStatuses).map(([k, v]) => [k, v === 'running' ? 'error' : v])
          )
          break
      }
      return next
    })
  }, [])

  const startRun = useCallback(async (streamUrl: string, question: string) => {
    // Cancel any in-flight run
    if (abortRef.current) abortRef.current.abort()
    const controller = new AbortController()
    abortRef.current = controller

    // Build run_id locally so we can initialise state immediately
    const runId = crypto.randomUUID()
    const initialRun = makeInitialRun(runId, question)
    setCurrentRun(initialRun)
    setIsStreaming(true)

    try {
      const response = await fetch(streamUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question }),
        signal: controller.signal,
      })

      if (!response.ok || !response.body) {
        throw new Error(`HTTP ${response.status}: ${await response.text()}`)
      }

      const reader = response.body.getReader()
      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break
        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        for (const line of lines) {
          if (!line.startsWith('data: ')) continue
          try {
            const evt = JSON.parse(line.slice(6)) as StreamEvent
            applyEvent(evt)
          } catch { /* skip malformed line */ }
        }
      }
    } catch (err: unknown) {
      if (err instanceof Error && err.name === 'AbortError') return
      const errorEvt: StreamEvent = {
        type: 'error',
        run_id: runId,
        timestamp: new Date().toISOString(),
        error: err instanceof Error ? err.message : String(err),
      }
      applyEvent(errorEvt)
    } finally {
      setIsStreaming(false)
      // Persist to history once streaming is done
      setCurrentRun(final => {
        if (final) appendToHistory(final)
        return final
      })
    }
  }, [applyEvent])

  const cancel = useCallback(() => {
    abortRef.current?.abort()
    setIsStreaming(false)
  }, [])

  return { currentRun, isStreaming, startRun, cancel }
}
