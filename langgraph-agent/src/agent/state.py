from typing import Any, TypedDict


class ToolCallPlan(TypedDict):
    tool_name: str
    arguments: dict
    purpose: str


class AgentState(TypedDict, total=False):
    question: str
    intent: str                     # lookup | traversal | aggregation | recommendation | schema
    intent_reasoning: str
    query_plan: list[ToolCallPlan]
    plan_reasoning: str
    tool_results: list[dict]        # [{"tool": str, "result": Any, "error": str|None}]
    answer: str
    recommendations: list[str]
    error: str | None
