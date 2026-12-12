import json
from langchain_core.tools import BaseTool
from agent.state import AgentState


def build_executor(tools: list[BaseTool]):
    """Return an executor node bound to the provided MCP tools."""
    tool_map: dict[str, BaseTool] = {t.name: t for t in tools}

    async def execute(state: AgentState) -> dict:
        results = []
        for call in state.get("query_plan", []):
            tool_name = call["tool_name"]
            arguments = call["arguments"]
            tool = tool_map.get(tool_name)
            if tool is None:
                results.append({
                    "tool": tool_name,
                    "purpose": call.get("purpose", ""),
                    "result": None,
                    "error": f"Tool '{tool_name}' not found in MCP server.",
                })
                continue
            try:
                raw = await tool.ainvoke(arguments)
                # Parse JSON strings back to objects for cleaner synthesis
                try:
                    parsed = json.loads(raw) if isinstance(raw, str) else raw
                except (json.JSONDecodeError, TypeError):
                    parsed = raw
                results.append({
                    "tool": tool_name,
                    "purpose": call.get("purpose", ""),
                    "result": parsed,
                    "error": None,
                })
            except Exception as exc:
                results.append({
                    "tool": tool_name,
                    "purpose": call.get("purpose", ""),
                    "result": None,
                    "error": str(exc),
                })
        return {"tool_results": results}

    return execute
