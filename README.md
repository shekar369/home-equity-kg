# Home Equity Knowledge Graph System

> **A production-pattern demonstration of Model Context Protocol (MCP) + LangGraph agents + real-time observability over a domain-specific knowledge graph.**

This project shows how to build an AI system where a conversational agent navigates a **SQLite-backed knowledge graph** of Home Equity lending data using standardised **MCP tools**, while a separate observability app visualises every step of the pipeline **live as it happens** — including every LLM call, every tool invocation, and a complete end-to-end flow diagram.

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

## LangGraph Pipeline — Full End-to-End Flow

Every question passes through five nodes. Each node has a typed role in the `AgentState`:

```mermaid
flowchart TD
    Q(["❓ User Question"])

    subgraph IC["🎯 1 · Intent Classifier"]
      IC_L["🤖 LLM — invoke_structured\nInputs: question\nOutputs: intent, reasoning\nIntents: lookup · traversal · aggregation\nrecommendation · schema"]
    end

    subgraph QP["🗺 2 · Query Planner"]
      QP_L["🤖 LLM — invoke_structured\nInputs: question + intent + tool catalog\nOutputs: tool_calls list + reasoning\nEach call: tool_name, arguments, purpose"]
    end

    subgraph EX["⚡ 3 · MCP Executor  (iterates over tool_calls)"]
      EX1["🔧 tool_call 0  →  raw result 0"]
      EX2["🔧 tool_call 1  →  raw result 1"]
      EXN["🔧 ... tool_call N  →  raw result N"]
      EX1 --> EX2 --> EXN
    end

    subgraph SA["✍ 4 · Answer Synthesis"]
      SA_L["🤖 LLM — invoke\nInputs: question + tool_results\nOutputs: answer  natural language markdown"]
    end

    subgraph REC["💡 5 · Recommendations"]
      REC_L["🤖 LLM — invoke_structured\nInputs: question + answer + tool_results\nOutputs: recommendations  2-4 follow-up questions"]
    end

    A(["✅ Final Answer + Recommendations"])

    Q --> IC --> QP --> EX --> SA --> REC --> A
    EX <-->|"8 MCP tools\nStreamable-HTTP\nPOST /mcp"| KG[("🗃️ SQLite\nKnowledge Graph")]
```

### AgentState — What Flows Between Stages

```python
class AgentState(TypedDict, total=False):
    question:          str                        # input
    intent:            str                        # set by Stage 1
    intent_reasoning:  str                        # set by Stage 1
    query_plan:        list[ToolCallPlan]          # set by Stage 2
    plan_reasoning:    str                        # set by Stage 2
    tool_results:      list[dict]                 # set by Stage 3 (one entry per tool call)
    answer:            str                        # set by Stage 4
    recommendations:   list[str]                  # set by Stage 5
    error:             str | None
```

### The 8 MCP Tools

| Tool | Purpose | Typical caller |
|---|---|---|
| `get_schema` | Returns all node types, fields, relationship patterns | Schema intent |
| `get_node` | Retrieves a single node by exact ID | Lookup intent |
| `get_nodes_by_type` | All nodes of a type with optional property filters | Aggregation / lookup |
| `get_neighbors` | Connected nodes with optional relationship + direction filter | Traversal |
| `get_subgraph` | Node + all reachable nodes within N hops | Deep traversal |
| `find_path` | Shortest path between two nodes (BFS) | Traversal |
| `search_nodes` | Full-text search across all node properties | Lookup |
| `aggregate` | count / sum / avg / min / max / list over a numeric field | Aggregation |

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

The Explorer subscribes to `POST /stream` and receives a live event feed. Every LLM call and tool invocation is emitted as the pipeline runs:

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

Each event updates the Explorer's ReactFlow canvas in real-time — nodes glow indigo while running, turn green when complete. After a run finishes, click **View Flow** to open a full Mermaid diagram of the entire run, including every LLM call (with model and token counts) and every MCP tool call, laid out as a top-down pipeline graph.

---

## Quick Start

### Prerequisites

- Python 3.11+
- Node.js 18+
- An API key for at least one supported LLM provider (see [LLM Provider Setup](#llm-provider-setup))

---

### 1 — MCP Knowledge Graph Server

```bash
cd mcp-kg-server

# Create and activate a virtual environment (recommended)
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env          # defaults are fine as-is
python src/server.py
# → http://localhost:8000/mcp
```

---

### 2 — LangGraph Agent

```bash
cd langgraph-agent

# Create and activate a virtual environment (recommended)
python -m venv .venv
# Windows:
.venv\Scripts\activate
# macOS / Linux:
source .venv/bin/activate

pip install -r requirements.txt
cp .env.example .env
# Edit .env — set your LLM provider and API key (see LLM Provider Setup below)
python src/main.py
# → http://localhost:8001
```

---

### 3 — Chat UI

```bash
cd chat-ui
npm install
npm run dev
# → http://localhost:5173
# Add your first agent: http://localhost:8001  (name it anything)
```

---

### 4 — Agent Explorer

```bash
cd agent-explorer
npm install
npm run dev
# → http://localhost:5174
# Stream URL is pre-configured to http://localhost:8001/stream
```

---

## LLM Provider Setup

The agent supports three providers out of the box. Set `LLM_PROVIDER` and the matching key in `langgraph-agent/.env`.

---

### Option A — NVIDIA NIM (Free Tier)

NVIDIA provides free API access to dozens of open models with no credit card required. The free tier gives ~1 000 inference calls per model per month.

**Step-by-step API key creation:**

1. Go to **[build.nvidia.com](https://build.nvidia.com)**
2. Click **Sign Up** (top-right) → create a free account with your email
3. Verify your email address
4. After login, click any model card (e.g. *Llama 3.1 70B Instruct*)
5. Click the **"Get API Key"** button on the model page
6. Click **"Generate Key"** in the dialog
7. Copy the key — it starts with `nvapi-` — and save it somewhere safe (shown only once)

**Recommended free models for this project:**

| Model ID | Strengths |
|---|---|
| `meta/llama-3.1-70b-instruct` | Great balance of quality and speed, 128K context |
| `meta/llama-3.3-70b-instruct` | Latest Llama, improved reasoning |
| `nvidia/llama-3.1-nemotron-70b-instruct-hf` | NVIDIA-fine-tuned, strong at structured output |
| `mistralai/mistral-nemo-12b-instruct` | Faster, lighter — good for classification |

**Configure `.env`:**

```env
LLM_PROVIDER=nvidia
LLM_MODEL=meta/llama-3.1-70b-instruct
NVIDIA_API_KEY=nvapi-xxxxxxxxxxxx
```

> **Note:** NVIDIA models use a prompt-based JSON extraction fallback for structured output (the `invoke_structured()` helper) since the NVIDIA endpoint doesn't expose OpenAI-style function calling through every model. This works well with Llama 3.1 70B+ but may need tweaking for smaller models.

---

### Option B — Anthropic

The highest quality option for structured reasoning tasks.

1. Sign up at **[console.anthropic.com](https://console.anthropic.com)**
2. Navigate to **API Keys** → **Create Key**
3. Copy the key (starts with `sk-ant-`)

```env
LLM_PROVIDER=anthropic
LLM_MODEL=claude-sonnet-4-6
ANTHROPIC_API_KEY=sk-ant-xxxxxxxxxxxx
```

Recommended models: `claude-sonnet-4-6` (default), `claude-haiku-4-5-20251001` (faster/cheaper).

---

### Option C — OpenAI

```env
LLM_PROVIDER=openai
LLM_MODEL=gpt-4o
OPENAI_API_KEY=sk-xxxxxxxxxxxx
```

Recommended models: `gpt-4o`, `gpt-4o-mini` (faster/cheaper).

---

## Configuration Reference

### `langgraph-agent/.env`

```env
# LLM Provider — choose one
LLM_PROVIDER=anthropic               # anthropic | openai | nvidia
LLM_MODEL=claude-sonnet-4-6          # see Provider Setup above

# API Keys — set only the one you need
ANTHROPIC_API_KEY=sk-ant-...
OPENAI_API_KEY=sk-...
NVIDIA_API_KEY=nvapi-...

# MCP Server
MCP_SERVER_URL=http://localhost:8000/mcp
MCP_SERVER_NAME=home_equity_kg

# Agent server
AGENT_HOST=0.0.0.0
AGENT_PORT=8001
```

### `mcp-kg-server/.env`

```env
MCP_HOST=0.0.0.0
MCP_PORT=8000
DB_PATH=data/kg.db
```

### Agent Explorer Settings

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
| MCP server | FastMCP `mcp[cli]>=1.3.0,<2.0.0` | Decorator-based tool registration, HTTP transport |
| Agent framework | LangGraph ≥ 0.2.50 | Explicit pipeline DAG, native `astream_events` |
| LLM | Anthropic / OpenAI / NVIDIA NIM | Multi-provider via `get_llm()` factory + `invoke_structured()` |
| Agent API | FastAPI + uvicorn | Async, SSE-friendly, CORS built-in |
| Chat frontend | React + Vite + Tailwind | Lightweight SPA, localStorage persistence |
| Live diagram | @xyflow/react (ReactFlow) | Live graph updates, custom neon-glow node components |
| Flow diagram | Mermaid v11 | Static E2E run diagram with subgraphs per stage |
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
│   ├── requirements.txt
│   └── .env.example
│
├── langgraph-agent/              ← Project 2
│   ├── src/
│   │   ├── main.py               ← FastAPI app, /query + /stream, EventMapper, lifespan
│   │   ├── llm.py                ← get_llm() factory + invoke_structured() helper
│   │   └── agent/
│   │       ├── graph.py          ← StateGraph compilation
│   │       ├── state.py          ← AgentState TypedDict
│   │       └── nodes/            ← One file per pipeline stage
│   ├── requirements.txt
│   └── .env.example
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
        ├── components/PipelineDiagram.tsx ← ReactFlow live diagram (neon glow)
        ├── components/TracePanel.tsx      ← Expandable LLM + tool cards
        └── pages/
            ├── ExplorerPage.tsx   ← Main view: live pipeline + trace
            ├── HistoryPage.tsx    ← Run history with View Flow button
            ├── SettingsPage.tsx   ← Stream URL config
            └── FlowPage.tsx       ← Full E2E Mermaid diagram for a completed run
```

---

## Sample Questions to Try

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
| `Who are all the borrowers with a credit score above 750?` | aggregation | Filters CreditScore nodes + neighbor lookup |
| `What is the full profile of the delinquent borrower?` | traversal | Multi-hop: Loan → Borrower → Property → Appraisal |
| `Which lenders have loans with LTV above 80%?` | traversal | Loan → Lender cross-filter |
| `Show me payment history for loan_005` | lookup | Direct loan → PaymentHistory traversal |

---

## License

MIT — build on it, extend it, ship it.
