import json
from pydantic import BaseModel, Field
from llm import get_llm
from agent.state import AgentState

_SYSTEM = """You are a Home Equity lending advisor generating follow-up recommendations.
Based on the user's question and the answer already provided, suggest 2–4 related questions
or actions that would provide additional value. These should be specific to the data returned,
not generic advice.

Examples:
- "Check the payment history of loan X to assess recent performance"
- "Compare the LTV ratios of all First National Bank loans"
- "Find the co-borrower relationship for the Miami property"
"""


class Recommendations(BaseModel):
    recommendations: list[str] = Field(
        description="2–4 specific follow-up questions or actions.",
        min_length=2,
        max_length=4,
    )


async def generate_recommendations(state: AgentState) -> dict:
    llm = get_llm()
    structured = llm.with_structured_output(Recommendations)
    prompt = (
        f"Original question: {state['question']}\n\n"
        f"Answer provided:\n{state.get('answer', '')}\n\n"
        f"Key data returned:\n"
        + json.dumps([r.get("result") for r in state.get("tool_results", [])], indent=2)[:2000]
        + "\n\nSuggest 2–4 follow-up questions or next steps."
    )
    result: Recommendations = await structured.ainvoke([
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": prompt},
    ])
    return {"recommendations": result.recommendations}
