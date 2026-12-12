from pydantic import BaseModel, Field
from typing import Literal
from llm import get_llm
from agent.state import AgentState

_SYSTEM = """You are an intent classifier for a Home Equity knowledge-graph question-answering system.

Classify the user's question into exactly one intent:

- lookup       : User wants to retrieve facts about a specific entity (borrower, loan, property, lender).
                 Example: "What is John Smith's credit score?" / "Show me loan FNB-HELOC-2021-0045 details"
- traversal    : User wants to follow relationships across multiple node types.
                 Example: "Which lender issued the loan secured by the Miami property?"
- aggregation  : User wants statistics or summaries across multiple nodes.
                 Example: "What is the average LTV ratio across all active loans?"
- recommendation: User wants risk assessments, advice, or comparative analysis.
                  Example: "Which loans are at risk of default?" / "How does Smith compare to other borrowers?"
- schema       : User wants to understand what data is available.
                 Example: "What information do you have?" / "What node types exist?"
"""


class IntentResult(BaseModel):
    intent: Literal["lookup", "traversal", "aggregation", "recommendation", "schema"]
    reasoning: str = Field(description="One sentence explaining why this intent was chosen.")


async def classify_intent(state: AgentState) -> dict:
    llm = get_llm()
    structured = llm.with_structured_output(IntentResult)
    result: IntentResult = await structured.ainvoke([
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": state["question"]},
    ])
    return {"intent": result.intent, "intent_reasoning": result.reasoning}
