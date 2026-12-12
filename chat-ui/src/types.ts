export interface Agent {
  id: string
  name: string
  url: string          // e.g. http://localhost:8001
  description: string
  createdAt: string
}

export interface Message {
  id: string
  role: 'user' | 'assistant'
  content: string
  intent?: string
  recommendations?: string[]
  toolCallsMade?: string[]
  timestamp: string
  error?: boolean
}
