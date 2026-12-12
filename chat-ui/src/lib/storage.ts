import type { Agent, Message } from '../types'

const AGENTS_KEY = 'chat_ui:agents'
const CONV_PREFIX = 'chat_ui:conv:'

export function getAgents(): Agent[] {
  try { return JSON.parse(localStorage.getItem(AGENTS_KEY) ?? '[]') }
  catch { return [] }
}

export function saveAgents(agents: Agent[]): void {
  localStorage.setItem(AGENTS_KEY, JSON.stringify(agents))
}

export function getMessages(agentId: string): Message[] {
  try { return JSON.parse(localStorage.getItem(CONV_PREFIX + agentId) ?? '[]') }
  catch { return [] }
}

export function saveMessages(agentId: string, messages: Message[]): void {
  localStorage.setItem(CONV_PREFIX + agentId, JSON.stringify(messages))
}

export function clearMessages(agentId: string): void {
  localStorage.removeItem(CONV_PREFIX + agentId)
}
