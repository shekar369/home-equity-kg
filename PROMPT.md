# Recreation Prompt

> Copy everything below this line into Claude Code (or any AI coding assistant) to recreate this entire system from scratch.

---

## System to Build: Home Equity Knowledge Graph System

Build a **four-project mono-repository** demonstrating a full-stack AI system using Model Context Protocol (MCP) + LangGraph agents + real-time observability.

---

## Architecture Overview

```
[chat-ui :5173] ──POST /query──────────────► [langgraph-agent :8001]
[agent-explorer :5174] ──POST /stream (SSE)──► [langgraph-agent :8001]
                                                        │
                                              MCP HTTP tools
                                                        │
                                              [mcp-kg-server :8000]
                                                        │
                                              SQLite knowledge graph
```

---

## Project 1: `mcp-kg-server` — MCP Knowledge Graph Server

**Tech:** Python, FastMCP (`mcp[cli]>=1.3.0`), SQLite (stdlib), uvicorn, python-dotenv

**Purpose:** Exposes a Home Equity lending knowledge graph as 8 MCP tools over HTTP (streamable-HTTP transport at `POST /mcp`).

### Database Schema (Labeled Property Graph)

Two tables:
```sql
CREATE TABLE nodes (id TEXT PRIMARY KEY, type TEXT NOT NULL, properties TEXT NOT NULL DEFAULT '{}');
CREATE TABLE edges (id TEXT PRIMARY KEY, source_id TEXT, target_id TEXT, relationship TEXT NOT NULL, properties TEXT DEFAULT '{}');
```

### Node Types (8 types, 56 total nodes)

| Type | Key Properties |
|---|---|
| `Borrower` | name, ssn_last4, annual_income, employment_status, employer, job_title, years_employed, monthly_debt_payments, debt_to_income_ratio, marital_status |
| `Property` | address, city, state, zip_code, property_type, square_footage, bedrooms, bathrooms, year_built, estimated_value, last_sale_price, last_sale_date |
| `Loan` | loan_number, loan_type (HELOC/HEL), credit_line_amount, current_balance, drawn_amount, interest_rate, rate_type, status (active/closed/delinquent), origination_date, maturity_date, ltv_ratio, cltv_ratio, monthly_payment, purpose, days_past_due |
| `Lender` | name, institution_type (commercial_bank/mortgage_company/credit_union), license_number, headquarters, states_licensed, max_ltv, max_cltv, min_credit_score |
| `CreditScore` | score (integer), bureau (Equifax/TransUnion), score_model (FICO Score 8), score_date, score_category (excellent/good/fair/poor) |
| `Appraisal` | appraisal_date, appraised_value, appraiser_name, appraisal_company, appraisal_type (full/drive_by), report_number |
| `PaymentHistory` | payment_date, scheduled_amount, payment_amount, payment_status (on_time/late_30/missed/paid_off), days_past_due |
| `RiskRating` | rating (Low/Moderate/High), rating_date, risk_score (float), probability_of_default, loss_given_default, risk_factors (array), analyst_notes |

### Edge Relationships (10 types, 65 total edges)

```
Borrower  --OWNS----------> Property
Borrower  --CO_OWNS--------> Property
Borrower  --CO_BORROWER----> Borrower
Borrower  --HAS_LOAN-------> Loan
Borrower  --HAS_CREDIT_SCORE-> CreditScore
Loan      --SECURED_BY-----> Property
Loan      --ISSUED_BY------> Lender
Loan      --HAS_PAYMENT----> PaymentHistory
Loan      --HAS_RISK_RATING-> RiskRating
Property  --HAS_APPRAISAL--> Appraisal
```

### Seed Data (Realistic Home Equity Portfolio)

Create these exact entities:

**Borrowers:**
- `borrower_001` John Smith — Software Engineer, $145K income, Austin TX
- `borrower_002` Sarah Johnson — Self-employed Consultant, $210K income, Denver CO
- `borrower_003` Michael Chen — Retired (Boeing), $78K income, Seattle WA
- `borrower_004` Emily Davis — Teacher, $68K income, Miami FL (married to Robert)
- `borrower_005` Robert Davis — Accountant, $95K income, Miami FL (co-borrower with Emily)

**Properties:** One per borrower (Austin SFH, Denver condo, Seattle SFH, Miami townhouse); Smith also owns a Chicago investment SFH.

**Lenders:** First National Bank (commercial, TX), Pacific Coast Lending (mortgage, CA), Heartland Credit Union (FL).

**Loans — 5 loans, varied statuses:**
- `loan_001` HELOC on Austin, First National, **active**, $85K drawn of $100K line, 7.25% variable
- `loan_002` HEL on Denver, Pacific Coast, **active**, $60K, 6.95% fixed
- `loan_003` HELOC on Seattle, First National, **active**, $150K drawn of $200K, 7.50% variable
- `loan_004` HEL on Miami, Heartland, **closed** (paid off early 2024), $45K, 5.99% fixed
- `loan_005` HEL on Chicago (Smith's investment), First National, **delinquent 93 days**, $55K, 8.25% fixed

**Credit Scores:** 2 per borrower (Equifax + TransUnion). Smith: 724/718, Johnson: 782/791, Chen: 681/675, E.Davis: 745/739, R.Davis: 762/755.

**Risk Ratings:** Low for loans 1,2,4; Moderate for loan_003 (retired borrower, variable rate); High for loan_005 (90+ delinquent, risk_factors: ["90_days_delinquent", "investment_property", "loss_of_income"]).

**Payment History:** 3 on-time for loans 1 & 2; loan_003 has one late_30 in 3 payments; loan_004 has paid_off; loan_005 has 1 on-time + 3 missed (days_past_due: 30, 60, 93).

### 8 MCP Tools to Expose

```python
get_schema()                                    # Graph schema + counts
get_node(node_id: str)                          # Single node by ID
get_nodes_by_type(node_type: str, filters: str) # All of a type, filters=JSON string
get_neighbors(node_id, relationship="", direction="both")  # Connected nodes
get_subgraph(node_id, depth=2)                  # N-hop neighbourhood
find_path(source_id, target_id)                 # BFS shortest path
search_nodes(query: str, node_type: str="")     # Full-text property search
aggregate(node_type, field, operation)          # count/sum/avg/min/max/list
```

**Server entry point:** Use `FastMCP.run(transport="streamable-http", host, port, path="/mcp")`. Init DB and seed on startup.

**Config (.env):** `MCP_HOST`, `MCP_PORT` (default 8000), `DB_PATH`.

---

## Project 2: `langgraph-agent` — LangGraph Agent Service

**Tech:** Python, LangGraph (`>=0.2.50`), langchain-core, langchain-anthropic, langchain-openai, langchain-mcp-adapters, FastAPI, python-dotenv, pydantic

**Purpose:** 5-stage LangGraph pipeline that takes a natural-language question, queries the MCP server, and returns a structured answer with recommendations. Exposes two endpoints: `POST /query` (sync) and `POST /stream` (SSE with live pipeline events).

### AgentState (TypedDict)

```python
class AgentState(TypedDict, total=False):
    question: str
    intent: str                    # lookup|traversal|aggregation|recommendation|schema
    intent_reasoning: str
    query_plan: list[ToolCallPlan] # [{tool_name, arguments, purpose}]
    plan_reasoning: str
    tool_results: list[dict]       # [{tool, purpose, result, error}]
    answer: str
    recommendations: list[str]
    error: str | None
```

### 5 Pipeline Nodes

**Node 1: `classify_intent`** — LLM with structured output `{intent, reasoning}`. Intents: lookup, traversal, aggregation, recommendation, schema.

**Node 2: `plan_query`** — LLM with structured output `QueryPlan({tool_calls: [{tool_name, arguments, purpose}], reasoning})`. System prompt includes complete tool catalog from Project 1 with example usages.

**Node 3: `execute`** — Mechanically iterates `query_plan`, calls each MCP tool via `langchain-mcp-adapters`, collects results. Built via factory function `build_executor(tools: list[BaseTool])` that closes over the tool map.

**Node 4: `synthesize_answer`** — LLM receives question + tool results, writes professional natural-language answer. System prompt: "You are a Home Equity lending analyst."

**Node 5: `generate_recommendations`** — LLM with structured output `{recommendations: list[str]}` (2–4 follow-up questions specific to the data returned).

**Graph edges:** linear `classify_intent → plan_query → execute → synthesize_answer → generate_recommendations → END`.

### LLM Factory

```python
def get_llm():
    provider = os.getenv("LLM_PROVIDER", "anthropic")  # or "openai"
    model = os.getenv("LLM_MODEL", "claude-sonnet-4-6")
    # Return ChatAnthropic or ChatOpenAI with temperature=0
```

### FastAPI App

**Lifespan:** Connect MCP client via `MultiServerMCPClient({name: {url, transport: "streamable_http"}})`, call `client.get_tools()`, compile `build_graph(tools)`, store on `app.state`.

**CORS:** `allow_origins=["*"]` for frontend dev.

**`POST /stream` SSE endpoint:** Use `graph.astream_events({"question": q}, version="v2")` and map events:

```python
PIPELINE_NODES = {"classify_intent","plan_query","execute","synthesize_answer","generate_recommendations"}

# Map these LangGraph event types to your own schema:
# on_chain_start  WHERE name IN PIPELINE_NODES  → {type:"node_start", node, timestamp}
# on_chain_end    WHERE name IN PIPELINE_NODES  → {type:"node_end", node, output, timestamp}
# on_chat_model_start WHERE metadata.langgraph_node IN PIPELINE_NODES → {type:"llm_start", node, model, prompt_preview}
# on_chat_model_end   WHERE metadata.langgraph_node IN PIPELINE_NODES → {type:"llm_end", node, model, tokens:{input,output}}
# on_tool_start   WHERE metadata.langgraph_node IN PIPELINE_NODES → {type:"tool_start", node, tool_name, tool_input}
# on_tool_end     WHERE metadata.langgraph_node IN PIPELINE_NODES → {type:"tool_end", node, tool_name, tool_output}
# Always emit: run_start (before loop), run_end (finally), error (except)
```

**Config (.env):** `LLM_PROVIDER`, `LLM_MODEL`, `ANTHROPIC_API_KEY`, `OPENAI_API_KEY`, `MCP_SERVER_URL` (default `http://localhost:8000/mcp`), `AGENT_PORT` (default 8001).

---

## Project 3: `chat-ui` — Chat Frontend

**Tech:** Vite + React 18 + TypeScript, Tailwind CSS, react-router-dom v6, react-markdown + remark-gfm, lucide-react

**Purpose:** Universal chat UI that works with any agent. Agents are registered in settings and stored in localStorage. Conversations are persisted per agent.

### Data Types

```typescript
interface Agent { id, name, url, description, createdAt }
interface Message { id, role: 'user'|'assistant', content, intent?, recommendations?, toolCallsMade?, timestamp, error? }
```

### Two Pages

**`/` ChatPage layout:**
- Left sidebar (`w-64`, `bg-slate-900`): agent list + Settings link
- Main area: chat window (messages scroll), input bar at bottom
- Clicking a recommendation pre-fills the input
- Messages use react-markdown for assistant content
- Sends `POST {agent.url}/query {question}` → `{answer, intent, recommendations, tool_calls_made}`

**`/settings` SettingsPage:**
- List existing agents with edit/delete
- Add new agent form: name (required), URL (required, validated), description
- Save/Cancel actions

**localStorage keys:** `chat_ui:agents` (agent array), `chat_ui:conv:{agentId}` (message array).

---

## Project 4: `agent-explorer` — Live Observability Dashboard

**Tech:** Vite + React 18 + TypeScript, Tailwind CSS, @xyflow/react v12, react-router-dom v6, lucide-react

**Purpose:** Independent observability app. Connects to any agent's SSE stream endpoint, shows a live ReactFlow pipeline diagram that updates as events arrive, a trace panel with expandable LLM and tool call details, and a run history (localStorage, 50 runs max).

### Data Types

```typescript
type NodeStatus = 'idle' | 'running' | 'done' | 'error'

interface RunTrace {
  run_id, question, start_time, end_time?, status: 'running'|'done'|'error',
  events: StreamEvent[], nodeStatuses: Record<string, NodeStatus>,
  totalTokens: {input, output}, toolCallCount, llmCallCount
}
```

### `useAgentStream` Hook

- Manages `fetch` with `ReadableStream` reader (not `EventSource` — POST not GET)
- Parses SSE `data:` lines into `StreamEvent` objects
- Uses functional state updates (`setCurrentRun(prev => ...)`) for thread-safe streaming
- `AbortController` to cancel in-flight streams
- Saves completed run to localStorage via `appendToHistory(run)`
- Exposes: `{ currentRun, isStreaming, startRun(url, question), cancel }`

### ReactFlow Diagram (`PipelineDiagram`)

5 horizontal custom nodes (`pipelineNode` type), positioned `x = 50 + i * 220, y = 120`:

```
[Intent Classifier] → [Query Planner] → [MCP Executor] → [Answer Synthesis] → [Recommendations]
```

**Node styling by status:**
- `idle`: gray border, white background
- `running`: blue border, `animate-pulse` glow (CSS animation `pulse-ring`)
- `done`: green border, green background tint
- `error`: red border, red background tint

**Edge styling:** dashed gray when idle → animated green when source is done → solid green when both done.

**Node shows when done:** LLM call count (🤖), tool call count (🔧), duration in seconds.

Pass `nodes` and `edges` as derived state (no `useNodesState`) since diagram is read-only. Set `nodesDraggable={false}`, `nodesConnectable={false}`.

### Trace Panel (`TracePanel`)

Right-side panel (40% width). Collapsible sections per node showing:
- Node name + status badge + duration
- LLM cards: model name, token counts (expandable to show prompt preview)
- Tool cards: tool name (expandable to show input/output JSON)

### Three Pages

**`/` ExplorerPage:** Split layout — ReactFlow diagram (60%) + TracePanel (40%). Top bar with question input + Ask/Stop button. Live stats strip (LLM calls, tool calls, token counts, duration, run_id).

**`/history` HistoryPage:** Table of past runs (timestamp, question, status, duration, LLM/tool counts). Expandable row shows event timeline with timestamps.

**`/settings` SettingsPage:** Configure `streamUrl` (default `http://localhost:8001/stream`), `queryUrl`, agent name. Saved to `explorer:config` in localStorage.

---

## Key Design Decisions to Preserve

1. **MCP transport: Streamable-HTTP** (not stdio) — makes the KG server independently deployable and testable with curl.

2. **LangGraph structured pipeline** (not ReAct) — 5 explicit nodes, not a free-running agent loop. Each node's input/output is typed via Pydantic.

3. **Query Planner produces a JSON plan** — the Executor runs it mechanically. This separates reasoning from execution and makes the trace deterministic.

4. **SSE via `fetch` + `ReadableStream`** (not `EventSource`) — `EventSource` only supports GET; the stream endpoint needs POST to send the question.

5. **Explorer is fully independent** — it only needs the `streamUrl`. It has no shared code or state with `chat-ui`.

6. **localStorage only** — no backend for the frontends. Agents, conversations, and run history all persist client-side.

7. **`astream_events(version="v2")`** — use `metadata.langgraph_node` to identify which pipeline node an LLM or tool event belongs to.

8. **Seed data quality** — the KG must include at least one delinquent loan, one closed/paid-off loan, co-borrower relationships, multi-property ownership, and varied risk ratings to demonstrate interesting traversal paths.

---

## File Structure to Produce

```
repo-root/
├── README.md           (architecture diagrams in Mermaid, setup guide, example questions)
├── PROMPT.md           (this file — recreation prompt)
├── .gitignore          (Python + Node + .env + *.db)
│
├── mcp-kg-server/
│   ├── src/
│   │   ├── server.py       (FastMCP, 8 tools, startup init+seed)
│   │   ├── database.py     (SQLite schema, get_connection, init_db, insert helpers)
│   │   ├── graph_ops.py    (get_node, get_nodes_by_type, get_neighbors, get_subgraph,
│   │   │                    find_path, search_nodes, aggregate, get_schema)
│   │   └── seed_data.py    (NODES list, EDGES list, seed_database())
│   ├── requirements.txt
│   └── .env.example
│
├── langgraph-agent/
│   ├── src/
│   │   ├── main.py         (FastAPI, CORS, /query, /stream, event mapper, lifespan)
│   │   ├── llm.py          (get_llm factory)
│   │   └── agent/
│   │       ├── state.py    (AgentState TypedDict)
│   │       ├── graph.py    (build_graph(tools) → compiled StateGraph)
│   │       └── nodes/
│   │           ├── intent_classifier.py
│   │           ├── query_planner.py
│   │           ├── executor.py          (build_executor(tools) factory)
│   │           ├── answer_synthesizer.py
│   │           └── recommender.py
│   ├── requirements.txt
│   └── .env.example
│
├── chat-ui/
│   ├── src/
│   │   ├── App.tsx          (BrowserRouter, 2 routes)
│   │   ├── types.ts         (Agent, Message)
│   │   ├── lib/storage.ts   (getAgents/saveAgents, getMessages/saveMessages/clearMessages)
│   │   └── pages/
│   │       ├── ChatPage.tsx
│   │       └── SettingsPage.tsx
│   ├── index.html, package.json, vite.config.ts, tailwind.config.js, tsconfig.json
│   └── .env.example (not needed — no backend)
│
└── agent-explorer/
    ├── src/
    │   ├── App.tsx          (BrowserRouter, 3 routes)
    │   ├── types.ts         (NodeStatus, StreamEvent, RunTrace, AgentConfig)
    │   ├── lib/storage.ts   (getConfig/saveConfig, getHistory/appendToHistory/clearHistory)
    │   ├── hooks/
    │   │   └── useAgentStream.ts
    │   ├── components/
    │   │   ├── PipelineDiagram.tsx   (@xyflow/react, custom pipelineNode type)
    │   │   └── TracePanel.tsx        (collapsible node sections, LLM + tool cards)
    │   └── pages/
    │       ├── ExplorerPage.tsx
    │       ├── HistoryPage.tsx
    │       └── SettingsPage.tsx
    └── index.html, package.json, vite.config.ts, tailwind.config.js, tsconfig.json
```

---

## Validation Checklist

After building, verify:

- [ ] `curl http://localhost:8000/mcp` returns MCP protocol response
- [ ] `curl http://localhost:8001/health` returns `{"status":"healthy","mcp_tools_loaded":8}`
- [ ] `curl -X POST http://localhost:8001/query -H "Content-Type: application/json" -d '{"question":"What data is available?"}'` returns a JSON answer
- [ ] `curl -X POST http://localhost:8001/stream -d '{"question":"List all borrowers"}' -H "Content-Type: application/json"` returns `data:` lines
- [ ] Chat UI at `:5173` can add an agent and receive a formatted answer
- [ ] Explorer at `:5174` shows all 5 nodes turning green sequentially during a question
- [ ] Explorer history page shows the run after it completes
- [ ] `get_nodes_by_type("Loan", '{"status":"delinquent"}')` returns `loan_005`
- [ ] `find_path("borrower_001", "lender_001")` returns a 3-node path through `loan_001`
