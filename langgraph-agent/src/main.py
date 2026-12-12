"""
Home Equity KG Agent — FastAPI service

POST /query   — Ask a question (request/response)
POST /stream  — Ask a question, receive LangGraph events as SSE
GET  /health  — Health check
GET  /tools   — List available MCP tools
"""
import json
import os
import sys
import uuid
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

sys.path.insert(0, str(Path(__file__).parent))

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent / ".env")

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

from langchain_mcp_adapters.client import MultiServerMCPClient
from agent.graph import build_graph


# ── Event mapping ─────────────────────────────────────────────────────────────

PIPELINE_NODES = {
    "classify_intent", "plan_query", "execute",
    "synthesize_answer", "generate_recommendations",
}


def _now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _safe(obj: Any, limit: int = 3000) -> Any:
    try:
        s = json.dumps(obj, default=str)
        return json.loads(s) if len(s) <= limit else json.loads(s[:limit] + '"...(truncated)"')
    except Exception:
        return str(obj)[:limit]


def map_langgraph_event(event: dict, run_id: str) -> dict | None:
    evt = event.get("event", "")
    name = event.get("name", "")
    meta = event.get("metadata", {})
    data = event.get("data", {})
    current_node = meta.get("langgraph_node", "")

    if evt == "on_chain_start" and name in PIPELINE_NODES:
        return {"type": "node_start", "run_id": run_id, "node": name, "timestamp": _now()}

    if evt == "on_chain_end" and name in PIPELINE_NODES:
        return {
            "type": "node_end", "run_id": run_id, "node": name, "timestamp": _now(),
            "output": _safe(data.get("output")),
        }

    if evt == "on_chat_model_start" and current_node in PIPELINE_NODES:
        messages = data.get("input", {}).get("messages", [])
        return {
            "type": "llm_start", "run_id": run_id, "node": current_node,
            "model": name, "timestamp": _now(),
            "prompt_preview": _safe(messages, 500),
        }

    if evt == "on_chat_model_end" and current_node in PIPELINE_NODES:
        output = data.get("output")
        usage: dict = {}
        if hasattr(output, "usage_metadata") and output.usage_metadata:
            usage = dict(output.usage_metadata)
        elif isinstance(output, dict):
            usage = output.get("usage_metadata") or {}
        return {
            "type": "llm_end", "run_id": run_id, "node": current_node,
            "model": name, "timestamp": _now(),
            "tokens": {
                "input": usage.get("input_tokens", 0),
                "output": usage.get("output_tokens", 0),
            },
        }

    if evt == "on_tool_start" and current_node in PIPELINE_NODES:
        return {
            "type": "tool_start", "run_id": run_id, "node": current_node,
            "tool_name": name, "timestamp": _now(),
            "tool_input": _safe(data.get("input")),
        }

    if evt == "on_tool_end" and current_node in PIPELINE_NODES:
        return {
            "type": "tool_end", "run_id": run_id, "node": current_node,
            "tool_name": name, "timestamp": _now(),
            "tool_output": _safe(data.get("output")),
        }

    return None


# ── Pydantic models ───────────────────────────────────────────────────────────

class QueryRequest(BaseModel):
    question: str
    model_config = {"json_schema_extra": {"example": {"question": "Which loans are currently delinquent?"}}}


class QueryResponse(BaseModel):
    question: str
    intent: str
    intent_reasoning: str
    answer: str
    recommendations: list[str]
    tool_calls_made: list[str]


# ── Lifespan ──────────────────────────────────────────────────────────────────

@asynccontextmanager
async def lifespan(app: FastAPI):
    mcp_url = os.getenv("MCP_SERVER_URL", "http://localhost:8000/mcp")
    mcp_name = os.getenv("MCP_SERVER_NAME", "home_equity_kg")
    print(f"Connecting to MCP server: {mcp_url}")
    async with MultiServerMCPClient(
        {mcp_name: {"url": mcp_url, "transport": "streamable_http"}}
    ) as client:
        tools = client.get_tools()
        print(f"Loaded {len(tools)} MCP tools: {[t.name for t in tools]}")
        app.state.tools = tools
        app.state.graph = build_graph(tools)
        yield


# ── App ───────────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Home Equity KG Agent",
    description="LangGraph agent over a Home Equity knowledge graph via MCP.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Endpoints ─────────────────────────────────────────────────────────────────

@app.get("/health")
async def health():
    return {"status": "healthy", "mcp_tools_loaded": len(getattr(app.state, "tools", []))}


@app.get("/tools")
async def list_tools():
    tools = getattr(app.state, "tools", [])
    return {"count": len(tools), "tools": [{"name": t.name, "description": t.description} for t in tools]}


@app.post("/query", response_model=QueryResponse)
async def query(request: QueryRequest):
    if not request.question.strip():
        raise HTTPException(status_code=422, detail="question must not be empty.")
    try:
        result = await app.state.graph.ainvoke({"question": request.question})
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Agent error: {exc}") from exc
    return QueryResponse(
        question=request.question,
        intent=result.get("intent", "unknown"),
        intent_reasoning=result.get("intent_reasoning", ""),
        answer=result.get("answer", ""),
        recommendations=result.get("recommendations", []),
        tool_calls_made=[r["tool"] for r in result.get("tool_results", [])],
    )


@app.post("/stream")
async def stream_query(request: QueryRequest):
    """
    SSE endpoint: emits LangGraph pipeline events in real-time.
    Event types: run_start | node_start | node_end | llm_start | llm_end |
                 tool_start | tool_end | run_end | error
    """
    if not request.question.strip():
        raise HTTPException(status_code=422, detail="question must not be empty.")

    run_id = str(uuid.uuid4())

    async def event_generator():
        yield f"data: {json.dumps({'type': 'run_start', 'run_id': run_id, 'question': request.question, 'timestamp': _now()})}\n\n"
        try:
            async for raw_event in app.state.graph.astream_events(
                {"question": request.question}, version="v2"
            ):
                mapped = map_langgraph_event(raw_event, run_id)
                if mapped:
                    yield f"data: {json.dumps(mapped)}\n\n"
        except Exception as exc:
            yield f"data: {json.dumps({'type': 'error', 'run_id': run_id, 'error': str(exc), 'timestamp': _now()})}\n\n"
        finally:
            yield f"data: {json.dumps({'type': 'run_end', 'run_id': run_id, 'timestamp': _now()})}\n\n"

    return StreamingResponse(
        event_generator(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


# ── Entry point ───────────────────────────────────────────────────────────────

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "main:app",
        host=os.getenv("AGENT_HOST", "0.0.0.0"),
        port=int(os.getenv("AGENT_PORT", "8001")),
        reload=False,
    )
