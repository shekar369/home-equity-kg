from langchain_core.tools import BaseTool
from langgraph.graph import StateGraph, END

from agent.state import AgentState
from agent.nodes.intent_classifier import classify_intent
from agent.nodes.query_planner import plan_query
from agent.nodes.executor import build_executor
from agent.nodes.answer_synthesizer import synthesize_answer
from agent.nodes.recommender import generate_recommendations


def build_graph(tools: list[BaseTool]):
    """
    Compile the LangGraph pipeline.
    Pipeline stages:
      classify_intent → plan_query → execute → synthesize_answer → generate_recommendations → END
    """
    executor = build_executor(tools)

    builder = StateGraph(AgentState)
    builder.add_node("classify_intent", classify_intent)
    builder.add_node("plan_query", plan_query)
    builder.add_node("execute", executor)
    builder.add_node("synthesize_answer", synthesize_answer)
    builder.add_node("generate_recommendations", generate_recommendations)

    builder.set_entry_point("classify_intent")
    builder.add_edge("classify_intent", "plan_query")
    builder.add_edge("plan_query", "execute")
    builder.add_edge("execute", "synthesize_answer")
    builder.add_edge("synthesize_answer", "generate_recommendations")
    builder.add_edge("generate_recommendations", END)

    return builder.compile()
