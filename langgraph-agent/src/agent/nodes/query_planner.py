import json
from pydantic import BaseModel, Field
from llm import get_llm
from agent.state import AgentState, ToolCallPlan

_SYSTEM = """You are a query planner for a Home Equity knowledge-graph system.
You will receive a user question and its classified intent.
Your job is to produce a precise, ordered plan of MCP tool calls that will answer it.

Available MCP tools:
1. get_schema()
   - No arguments. Returns all node types, their fields, and relationship patterns.
   - Use this when you need to understand the data structure.

2. get_node(node_id: str)
   - Retrieve a single node by exact ID.
   - Node ID patterns: borrower_001..005, property_001..005, loan_001..005,
     lender_001..003, cs_001_eq/tu..cs_005_eq/tu, ap_001_a/b..ap_005_a/b,
     ph_001_1..ph_005_4, rr_001..rr_005

3. get_nodes_by_type(node_type: str, filters: str = "{}")
   - Get all nodes of a type. filters is a JSON string of exact-match key/value pairs.
   - Types: Borrower, Property, Loan, Lender, CreditScore, Appraisal, PaymentHistory, RiskRating

4. get_neighbors(node_id: str, relationship: str = "", direction: str = "both")
   - Get connected nodes. relationship filter: OWNS, HAS_LOAN, SECURED_BY, ISSUED_BY,
     HAS_CREDIT_SCORE, HAS_APPRAISAL, HAS_PAYMENT, HAS_RISK_RATING, CO_BORROWER, CO_OWNS

5. get_subgraph(node_id: str, depth: int = 2)
   - Get node + all reachable nodes within depth hops.

6. find_path(source_id: str, target_id: str)
   - Find shortest path between two nodes.

7. search_nodes(query: str, node_type: str = "")
   - Full-text search across all node properties.

8. aggregate(node_type: str, field: str, operation: str)
   - Statistics: operation is one of count, sum, avg, min, max, list.
   - Useful fields by type:
     Loan: interest_rate, ltv_ratio, cltv_ratio, current_balance, monthly_payment
     CreditScore: score
     RiskRating: risk_score, probability_of_default

Rules:
- Use the minimum number of tool calls needed.
- Prefer specific tools over broad ones (get_node over get_subgraph when you know the ID).
- For multi-hop questions, chain get_neighbors calls.
- For "who/what" questions about unknown IDs, start with search_nodes or get_nodes_by_type.
- Always include a clear purpose for each tool call.
"""


class PlannedCall(BaseModel):
    tool_name: str = Field(description="Exact MCP tool name from the list above.")
    arguments: dict = Field(description="Tool arguments as a dict.")
    purpose: str = Field(description="Why this call is needed to answer the question.")


class QueryPlan(BaseModel):
    tool_calls: list[PlannedCall] = Field(description="Ordered list of tool calls.")
    reasoning: str = Field(description="Overall strategy for answering the question.")


async def plan_query(state: AgentState) -> dict:
    llm = get_llm()
    structured = llm.with_structured_output(QueryPlan)
    prompt = (
        f"Question: {state['question']}\n"
        f"Classified intent: {state['intent']} — {state.get('intent_reasoning', '')}\n\n"
        "Produce a tool call plan to answer this question."
    )
    result: QueryPlan = await structured.ainvoke([
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": prompt},
    ])
    plan: list[ToolCallPlan] = [
        {"tool_name": c.tool_name, "arguments": c.arguments, "purpose": c.purpose}
        for c in result.tool_calls
    ]
    return {"query_plan": plan, "plan_reasoning": result.reasoning}
