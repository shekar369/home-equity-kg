import json
from llm import get_llm
from agent.state import AgentState

_SYSTEM = """You are an expert Home Equity lending analyst.
You will receive a user question and the raw results from one or more
knowledge-graph tool calls. Synthesize these results into a clear,
accurate, and professional natural-language answer.

Guidelines:
- Be concise but complete. Use bullet points or short paragraphs as appropriate.
- Include specific numbers and dates from the data.
- Highlight anything unusual (delinquencies, high risk ratings, etc.).
- Do NOT invent data not present in the tool results.
- If a tool returned an error, acknowledge the gap and answer from available data.
"""


async def synthesize_answer(state: AgentState) -> dict:
    llm = get_llm()
    tool_results_text = json.dumps(state.get("tool_results", []), indent=2)
    prompt = (
        f"User question: {state['question']}\n\n"
        f"Query plan reasoning: {state.get('plan_reasoning', '')}\n\n"
        f"Tool results:\n{tool_results_text}\n\n"
        "Please provide a clear, professional answer to the user's question."
    )
    response = await llm.ainvoke([
        {"role": "system", "content": _SYSTEM},
        {"role": "user", "content": prompt},
    ])
    return {"answer": response.content}
