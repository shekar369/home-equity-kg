# Home Equity Knowledge Graph System

> **A production-pattern demonstration of Model Context Protocol (MCP) + LangGraph agents + real-time observability over a domain-specific knowledge graph.**

This project shows how to build an AI system where a conversational agent navigates a **SQLite-backed knowledge graph** of Home Equity lending data using standardised **MCP tools**, while a separate observability app visualises every step of the pipeline **live as it happens**.

---

## Why This Exists

Modern AI agents need three things beyond a smart model:

1. **Structured domain knowledge** — not just documents, but entities and relationships
2. **Composable tooling** — MCP decouples the data layer from the agent so either can evolve independently
3. **Full traceability** — knowing *exactly* which model calls and tool invocations produced an answer

This repo demonstrates all three in a minimal but realistic setting using a Home Equity loan portfolio as the domain.

---

## System Architecture

```mermaid
graph TB
    subgraph FE["🖥️  Frontend  (Vite + React + Tailwind)"]
        Chat["💬 chat-ui\nport 5173\nMulti-agent chat interface"]
        Explorer["🔍 agent-explorer\nport 5174\nLive pipeline observability"]
    end

    subgraph BE["⚙️  Backend  (Python + FastAPI)"]
        Agent["🤖 langgraph-agent\nport 8001\n5-stage LangGraph pipeline"]
        MCP["🗃️ mcp-kg-server\nport 8000\nFastMCP + SQLite KG"]
    end

    subgraph DATA["📊  Data Layer"]
        DB[("SQLite\nKnowledge Graph\n56 nodes · 65 edges")]
    end

    Chat     -->|"POST /query → JSON"| Agent
    Explorer -->|"POST /stream → SSE"| Agent
    Agent    -->|"8 MCP tools over HTTP"| MCP
    MCP      -->|"SQL queries"| DB
```

---

## The Four Projects

| # | Project | Stack | Port | Role |
|---|---------|-------|------|------|
| 1 | `mcp-kg-server` | Python · FastMCP · SQLite | 8000 | Exposes the knowledge graph as 8 MCP tools over HTTP |
| 2 | `langgraph-agent` | Python · LangGraph · FastAPI | 8001 | 5-stage pipeline: classify → plan → execute → synthesize → recommend |
| 3 | `chat-ui` | React · Vite · Tailwind | 5173 | Multi-agent chat; agents added via settings; conversations persisted locally |
| 4 | `agent-explorer` | React · Vite · ReactFlow | 5174 | Live pipeline diagram + full trace of every LLM call and MCP tool invocation |

---

## Knowledge Graph — Data Model

The graph models a Home Equity lending portfolio using a **labeled property graph** (nodes + edges stored in SQLite).

```mermaid
graph LR
    B([Borrower]) -->|OWNS| P([Property])
    B            -->|CO_OWNS| P
    B            -->|CO_BORROWER| B
    B            -->|HAS_LOAN| L([Loan])
    B            -->|HAS_CREDIT_SCORE| CS([CreditScore])
    L            -->|SECURED_BY| P
    L            -->|ISSUED_BY| LE([Lender])
    L            -->|HAS_PAYMENT| PH([PaymentHistory])
    L            -->|HAS_RISK_RATING| RR([RiskRating])
    P            -->|HAS_APPRAISAL| AP([Appraisal])
```

### Seed Data Summary

| Node Type | Count | Key Properties |
|---|---|---|
| Borrower | 5 | name, annual_income, employment_status, DTI ratio |
| Property | 5 | address, state, type, estimated_value, sq_footage |
| Loan | 5 | loan_type (HELOC/HEL), status, interest_rate, LTV, balance |
| Lender | 3 | name, institution_type, max_LTV, min_credit_score |
| CreditScore | 10 | score, bureau (Equifax/TransUnion), score_model |
| Appraisal | 8 | appraised_value, appraisal_type, date |
| PaymentHistory | 14 | payment_status, days_past_due, amount |
| RiskRating | 5 | rating (Low→High), probability_of_default, risk_factors |

Loan statuses covered: `active`, `closed`, `delinquent` (93 days past due).

---

## LangGraph Pipeline — 5 Stages

Every question passes through five nodes before returning an answer:

```mermaid
flowchart LR
    Q(["❓ User Question"])
    C["🎯 1. Intent Classifier\n────────────────\nlookup · traversal\naggregation\nrecommendation · schema"]
    P["📋 2. Query Planner\n────────────────\nStructured plan of\nMCP tool calls + reasoning"]
    E["⚡ 3. MCP Executor\n────────────────\nCalls graph tools\ncollects raw results"]
    S["📝 4. Answer Synthesis\n────────────────\nNatural language answer\nfrom graph data"]
    R["💡 5. Recommendations\n────────────────\n2–4 follow-up questions\nfor further exploration"]
    A(["✅ Final Answer"])

    Q --> C --> P --> E --> S --> R --> A
    E <-->|"8 MCP tools\nHTTP / SSE"| KG[("🗃️ Knowledge\nGraph")]
```

### The 8 MCP Tools

| Tool | Purpose |
|---|---|
| `get_schema` | Returns all node types, fields, relationship patterns |
| `get_node` | Retrieves a single node by exact ID |
| `get_nodes_by_type` | All nodes of a type with optional property filters |
| `get_neighbors` | Connected nodes with optional relationship + direction filter |
| `get_subgraph` | Node + all reachable nodes within N hops |
| `find_path` | Shortest path between two nodes (BFS) |
| `search_nodes` | Full-text search across all node properties |
| `aggregate` | count / sum / avg / min / max / list over a numeric field |

---

## Request Flow — End to End

```mermaid
sequenceDiagram
    actor User
    participant Chat  as 💬 chat-ui
    participant Agent as 🤖 langgraph-agent
    participant MCP   as 🗃️ mcp-kg-server
    participant DB    as 📊 SQLite KG

    User  ->> Chat  : "Which loans are delinquent?"
    Chat  ->> Agent : POST /query {"question": "..."}

    Note over Agent: Stage 1 — Classify Intent
    Note over Agent: → aggregation

    Note over Agent: Stage 2 — Query Planner
    Note over Agent: → get_nodes_by_type("Loan", {"status":"delinquent"})

    Agent ->> MCP   : get_nodes_by_type
    MCP   ->> DB    : SELECT * FROM nodes WHERE type='Loan'
    DB   -->> MCP   : loan_005 (93 days past due, High risk)
    MCP  -->> Agent : [{loan details with risk rating}]

    Note over Agent: Stage 4 — Synthesize Answer
    Note over Agent: Stage 5 — Recommendations

    Agent -->> Chat : {answer, intent, recommendations, tool_calls_made}
    Chat  -->> User : Formatted response + 3 follow-up suggestions
```

---

## Real-Time Observability — SSE Event Stream

The Explorer subscribes to `POST /stream` and receives a live event feed:

```mermaid
sequenceDiagram
    participant Explorer as 🔍 agent-explorer
    participant Agent    as 🤖 langgraph-agent

    Explorer ->> Agent    : POST /stream {"question": "..."}

    Agent   -->> Explorer : data: {"type":"run_start",   "run_id":"..."}
    Agent   -->> Explorer : data: {"type":"node_start",  "node":"classify_intent"}
    Agent   -->> Explorer : data: {"type":"llm_start",   "model":"claude-sonnet-4-6"}
    Agent   -->> Explorer : data: {"type":"llm_end",     "tokens":{"input":342,"output":48}}
    Agent   -->> Explorer : data: {"type":"node_end",    "node":"classify_intent"}
    Agent   -->> Explorer : data: {"type":"node_start",  "node":"plan_query"}
    Agent   -->> Explorer : data: {"type":"llm_end",     "tokens":{"input":891,"output":123}}
    Agent   -->> Explorer : data: {"type":"node_end",    "node":"plan_query"}
    Agent   -->> Explorer : data: {"type":"node_start",  "node":"execute"}
    Agent   -->> Explorer : data: {"type":"tool_start",  "tool_name":"get_nodes_by_type"}
    Agent   -->> Explorer : data: {"type":"tool_end",    "tool_output":[...]}
    Agent   -->> Explorer : data: {"type":"node_end",    "node":"execute"}
    Agent   -->> Explorer : data: {"type":"node_start",  "node":"synthesize_answer"}
    Agent   -->> Explorer : data: {"type":"node_end",    "node":"synthesize_answer"}
    Agent   -->> Explorer : data: {"type":"node_start",  "node":"generate_recommendations"}
    Agent   -->> Explorer : data: {"type":"node_end",    "node":"generate_recommendations"}
    Agent   -->> Explorer : data: {"type":"run_end"}

    Note over Explorer: ReactFlow diagram<br/>updates each node<br/>idle → running → done
```

Each event updates the Explorer's ReactFlow canvas in real-time — nodes pulse blue while running, turn green when complete.

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- An Anthropic or OpenAI API key

### 1 — MCP Knowledge Graph Server

```bash
cd mcp-kg-server
pip install -r requirements.txt
cp .env.example .env          # defaults are fine as-is
python src/server.py
# → http://localhost:8000/mcp
```

### 2 — LangGraph Agent

```bash
cd langgraph-agent
pip install -r requirements.txt
cp .env.example .env
# Edit .env: set ANTHROPIC_API_KEY or OPENAI_API_KEY + LLM_PROVIDER
python src/main.py
# → http://localhost:8001
```

### 3 — Chat UI

```bash
cd chat-ui
npm install
npm run dev
# → http://localhost:5173
# Add your first agent: http://localhost:8001  (name it anything)
```

### 4 — Agent Explorer

```bash
cd agent-explorer
npm install
npm run dev
# → http://localhost:5174
# Stream URL is pre-configured to http://localhost:8001/stream
```

---

## Example Questions to Try

| Question | Intent | Interesting because |
|---|---|---|
| `Which loans are currently delinquent?` | aggregation | Finds loan_005 (93 days past due, High risk) |
| `What is John Smith's credit score?` | lookup | Traverses Borrower → CreditScore edges |
| `Which lender issued the loan on the Seattle property?` | traversal | 3-hop path: Property → Loan → Lender |
| `Compare average LTV ratios across all active loans` | aggregation | Uses `aggregate` tool |
| `What is the relationship between Emily and Robert Davis?` | traversal | CO_BORROWER + CO_OWNS edges |
| `Show me all loans with a High risk rating` | recommendation | Crosses Loan → RiskRating |
| `What data do you have available?` | schema | Calls `get_schema` only |
| `Which properties have had more than one appraisal?` | traversal | Property → HAS_APPRAISAL (count > 1) |

---

## Configuration Reference

### langgraph-agent `.env`

```env
LLM_PROVIDER=anthropic          # or "openai"
LLM_MODEL=claude-sonnet-4-6     # or gpt-4o, etc.
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...           # only if using openai
MCP_SERVER_URL=http://localhost:8000/mcp
AGENT_PORT=8001
```

### agent-explorer Settings Page

Navigate to `http://localhost:5174/settings` and set:
- **Stream URL**: `http://localhost:8001/stream`

---

## API Reference

### langgraph-agent

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check + MCP tool count |
| `GET` | `/tools` | List all loaded MCP tools |
| `POST` | `/query` | Synchronous Q&A `{question}` → `{answer, intent, recommendations, tool_calls_made}` |
| `POST` | `/stream` | Streaming SSE `{question}` → event stream |

### mcp-kg-server

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Health check |
| `POST` | `/mcp` | MCP Streamable-HTTP transport endpoint |

---

## Tech Stack

| Layer | Technology | Why |
|---|---|---|
| KG storage | SQLite (labeled property graph) | Zero-dependency, file-based, queryable |
| MCP server | FastMCP (Python) | Decorator-based tool registration, HTTP transport |
| Agent framework | LangGraph | Explicit pipeline DAG, native `astream_events` |
| LLM | Anthropic / OpenAI (configurable) | Structured output for planner + classifier nodes |
| Agent API | FastAPI + uvicorn | Async, SSE-friendly, CORS built-in |
| Chat frontend | React + Vite + Tailwind | Lightweight SPA, localStorage persistence |
| Diagram | @xyflow/react (ReactFlow) | Live graph updates, custom node components |
| Styling | Tailwind CSS | Utility-first, consistent across both SPAs |

---

## Project Structure

```
home-equity-kg/
├── README.md                     ← You are here
├── PROMPT.md                     ← Full recreation prompt for AI assistants
├── .gitignore
│
├── mcp-kg-server/                ← Project 1
│   ├── src/
│   │   ├── server.py             ← FastMCP entry point, 8 tools
│   │   ├── database.py           ← SQLite schema + connection
│   │   ├── graph_ops.py          ← All graph operations
│   │   └── seed_data.py          ← 56 nodes + 65 edges
│   └── requirements.txt
│
├── langgraph-agent/              ← Project 2
│   ├── src/
│   │   ├── main.py               ← FastAPI app, /query + /stream endpoints
│   │   ├── llm.py                ← Configurable LLM factory
│   │   └── agent/
│   │       ├── graph.py          ← StateGraph compilation
│   │       ├── state.py          ← AgentState TypedDict
│   │       └── nodes/            ← One file per pipeline stage
│   └── requirements.txt
│
├── chat-ui/                      ← Project 3
│   └── src/
│       ├── pages/ChatPage.tsx    ← Chat + sidebar
│       ├── pages/SettingsPage.tsx← Agent registry
│       └── lib/storage.ts        ← localStorage helpers
│
└── agent-explorer/               ← Project 4
    └── src/
        ├── hooks/useAgentStream.ts    ← SSE reader + run state
        ├── components/PipelineDiagram.tsx ← ReactFlow live diagram
        ├── components/TracePanel.tsx      ← Event timeline UI
        └── pages/
            ├── ExplorerPage.tsx   ← Main view
            ├── HistoryPage.tsx    ← Audit log
            └── SettingsPage.tsx   ← Stream URL config
```

---

## License

MIT — build on it, extend it, ship it.
