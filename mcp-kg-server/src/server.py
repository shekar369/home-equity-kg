"""
Home Equity Knowledge Graph — MCP Server (HTTP/Streamable-HTTP transport)

Exposes 8 tools for graph traversal and aggregation over a SQLite labeled
property graph seeded with realistic Home Equity lending data.
"""
import os
import json
import sys
from pathlib import Path

# Allow running directly from src/
sys.path.insert(0, str(Path(__file__).parent))

from dotenv import load_dotenv
load_dotenv(Path(__file__).parent.parent / ".env")

from mcp.server.fastmcp import FastMCP
from database import init_db
from seed_data import seed_database
import graph_ops as g

mcp = FastMCP(
    "home-equity-kg",
    instructions=(
        "Knowledge graph of Home Equity lending data. "
        "Nodes: Borrower, Property, Loan, Lender, CreditScore, Appraisal, "
        "PaymentHistory, RiskRating. "
        "Call get_schema() first to understand the graph structure."
    ),
)

# ── Tools ─────────────────────────────────────────────────────────────────────

@mcp.tool()
def get_schema() -> str:
    """
    Return the full graph schema: all node types with their property fields
    and counts, plus every relationship pattern (source → relationship → target).
    Call this first to understand what data is available before planning queries.
    """
    return json.dumps(g.get_schema(), indent=2)


@mcp.tool()
def get_node(node_id: str) -> str:
    """
    Retrieve a single node by its exact ID.
    Returns the node's type and all properties, or an error if not found.

    Example IDs: borrower_001, loan_003, property_002, lender_001
    """
    result = g.get_node(node_id)
    if result is None:
        return json.dumps({"error": f"Node '{node_id}' not found."})
    return json.dumps(result, indent=2)


@mcp.tool()
def get_nodes_by_type(node_type: str, filters: str = "{}") -> str:
    """
    Retrieve all nodes of a given type with optional property filters.

    Args:
        node_type: One of Borrower, Property, Loan, Lender, CreditScore,
                   Appraisal, PaymentHistory, RiskRating
        filters:   JSON string of key/value pairs to filter by exact match.
                   Example: '{"status": "delinquent"}' or '{"state": "TX"}'
    """
    try:
        f = json.loads(filters) if filters else {}
    except json.JSONDecodeError:
        return json.dumps({"error": "filters must be a valid JSON object string."})
    return json.dumps(g.get_nodes_by_type(node_type, f or None), indent=2)


@mcp.tool()
def get_neighbors(
    node_id: str,
    relationship: str = "",
    direction: str = "both",
) -> str:
    """
    Get all nodes connected to a given node.

    Args:
        node_id:      ID of the starting node.
        relationship: Optional relationship type to filter by (e.g. OWNS,
                      HAS_LOAN, SECURED_BY, ISSUED_BY, HAS_CREDIT_SCORE,
                      HAS_APPRAISAL, HAS_PAYMENT, HAS_RISK_RATING, CO_BORROWER,
                      CO_OWNS). Leave empty for all relationships.
        direction:    "out" (edges leaving node), "in" (edges arriving),
                      or "both" (default).

    Returns list of {direction, relationship, edge_properties, node}.
    """
    return json.dumps(
        g.get_neighbors(node_id, relationship or None, direction),
        indent=2,
    )


@mcp.tool()
def get_subgraph(node_id: str, depth: int = 2) -> str:
    """
    Return a subgraph containing the given node and all nodes reachable
    within `depth` hops. Useful for neighbourhood exploration.

    Args:
        node_id: Starting node ID.
        depth:   Number of hops to traverse (1–3 recommended; default 2).

    Returns {nodes: [...], edges: [...]}.
    """
    if not 1 <= depth <= 4:
        return json.dumps({"error": "depth must be between 1 and 4."})
    return json.dumps(g.get_subgraph(node_id, depth), indent=2)


@mcp.tool()
def find_path(source_id: str, target_id: str) -> str:
    """
    Find the shortest path between two nodes in the graph.
    Returns the ordered list of nodes along the path, or an error if no
    path exists.

    Example: find_path("borrower_001", "lender_001") reveals which loan
    connects a borrower to their lender.
    """
    path = g.find_path(source_id, target_id)
    if path is None:
        return json.dumps({"error": f"No path found between '{source_id}' and '{target_id}'."})
    return json.dumps({"path_length": len(path), "nodes": path}, indent=2)


@mcp.tool()
def search_nodes(query: str, node_type: str = "") -> str:
    """
    Full-text search across all node IDs, types, and serialised properties.

    Args:
        query:     Search string (case-insensitive substring match).
        node_type: Optional node type to restrict the search scope.

    Useful for finding nodes when you know a name, address, loan number, etc.
    Example: search_nodes("Austin") or search_nodes("delinquent", "Loan")
    """
    return json.dumps(
        g.search_nodes(query, node_type or None),
        indent=2,
    )


@mcp.tool()
def aggregate(node_type: str, field: str, operation: str) -> str:
    """
    Compute a statistic over a numeric property across all nodes of a type.

    Args:
        node_type: Node type to aggregate over (e.g. Loan, CreditScore).
        field:     Property name to aggregate (e.g. interest_rate, score,
                   current_balance, ltv_ratio, risk_score).
        operation: One of: count, sum, avg, min, max, list.

    Example: aggregate("Loan", "interest_rate", "avg") returns the average
    interest rate across all loans.
    """
    return json.dumps(g.aggregate(node_type, field, operation), indent=2)


# ── Startup ───────────────────────────────────────────────────────────────────

def main() -> None:
    init_db()
    seed_database()
    host = os.getenv("MCP_HOST", "0.0.0.0")
    port = int(os.getenv("MCP_PORT", "8000"))
    print(f"Starting MCP Knowledge Graph server on http://{host}:{port}/mcp")
    mcp.run(transport="streamable-http", host=host, port=port, path="/mcp")


if __name__ == "__main__":
    main()
