import type { AgentConfig, RunTrace } from '../types'

const CONFIG_KEY = 'explorer:config'
const HISTORY_KEY = 'explorer:history'
const MAX_HISTORY = 50

export function getConfig(): AgentConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) return JSON.parse(raw)
  } catch { /* ignore */ }
  return {
    name: 'Home Equity KG Agent',
    streamUrl: 'http://localhost:8001/stream',
    queryUrl: 'http://localhost:8001/query',
  }
}

export function saveConfig(config: AgentConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config))
}

export function getHistory(): RunTrace[] {
  try { return JSON.parse(localStorage.getItem(HISTORY_KEY) ?? '[]') }
  catch { return [] }
}

export function appendToHistory(run: RunTrace): void {
  const history = getHistory()
  const updated = [run, ...history].slice(0, MAX_HISTORY)
  localStorage.setItem(HISTORY_KEY, JSON.stringify(updated))
}

export function clearHistory(): void {
  localStorage.removeItem(HISTORY_KEY)
}
