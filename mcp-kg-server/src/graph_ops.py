import json
from collections import deque
from typing import Any

from database import get_connection


def _row_to_node(row) -> dict:
    return {"id": row["id"], "type": row["type"], "properties": json.loads(row["properties"])}


def _row_to_edge(row) -> dict:
    return {
        "id": row["id"],
        "source_id": row["source_id"],
        "target_id": row["target_id"],
        "relationship": row["relationship"],
        "properties": json.loads(row["properties"]),
    }


# ── Node queries ──────────────────────────────────────────────────────────────

def get_node(node_id: str) -> dict | None:
    with get_connection() as conn:
        row = conn.execute("SELECT * FROM nodes WHERE id = ?", (node_id,)).fetchone()
        return _row_to_node(row) if row else None


def get_nodes_by_type(node_type: str, filters: dict | None = None) -> list[dict]:
    with get_connection() as conn:
        rows = conn.execute("SELECT * FROM nodes WHERE type = ?", (node_type,)).fetchall()
    nodes = [_row_to_node(r) for r in rows]
    if filters:
        nodes = [
            n for n in nodes
            if all(str(n["properties"].get(k)) == str(v) for k, v in filters.items())
        ]
    return nodes


def search_nodes(query: str, node_type: str | None = None) -> list[dict]:
    q = query.lower()
    with get_connection() as conn:
        if node_type:
            rows = conn.execute("SELECT * FROM nodes WHERE type = ?", (node_type,)).fetchall()
        else:
            rows = conn.execute("SELECT * FROM nodes").fetchall()
    return [
        _row_to_node(r) for r in rows
        if q in r["id"].lower() or q in r["type"].lower() or q in r["properties"].lower()
    ]


# ── Edge / traversal queries ──────────────────────────────────────────────────

def get_neighbors(
    node_id: str,
    relationship: str | None = None,
    direction: str = "both",
) -> list[dict]:
    results = []
    with get_connection() as conn:
        def _fetch(col_self: str, col_other: str) -> list:
            q = f"SELECT * FROM edges WHERE {col_self} = ?"
            params: list[Any] = [node_id]
            if relationship:
                q += " AND relationship = ?"
                params.append(relationship)
            return conn.execute(q, params).fetchall()

        outgoing = _fetch("source_id", "target_id") if direction in ("out", "both") else []
        incoming = _fetch("target_id", "source_id") if direction in ("in", "both") else []

        for edge_row in outgoing:
            neighbor = get_node(edge_row["target_id"])
            if neighbor:
                results.append({
                    "direction": "out",
                    "relationship": edge_row["relationship"],
                    "edge_properties": json.loads(edge_row["properties"]),
                    "node": neighbor,
                })

        for edge_row in incoming:
            neighbor = get_node(edge_row["source_id"])
            if neighbor:
                results.append({
                    "direction": "in",
                    "relationship": edge_row["relationship"],
                    "edge_properties": json.loads(edge_row["properties"]),
                    "node": neighbor,
                })
    return results


def get_subgraph(node_id: str, depth: int = 2) -> dict:
    visited_nodes: dict[str, dict] = {}
    visited_edge_ids: set[str] = set()
    edges_out: list[dict] = []

    def traverse(nid: str, current_depth: int) -> None:
        if current_depth > depth or nid in visited_nodes:
            return
        node = get_node(nid)
        if not node:
            return
        visited_nodes[nid] = node
        if current_depth >= depth:
            return
        with get_connection() as conn:
            rows = conn.execute(
                "SELECT * FROM edges WHERE source_id = ? OR target_id = ?", (nid, nid)
            ).fetchall()
        for row in rows:
            if row["id"] not in visited_edge_ids:
                visited_edge_ids.add(row["id"])
                edges_out.append(_row_to_edge(row))
            next_id = row["target_id"] if row["source_id"] == nid else row["source_id"]
            traverse(next_id, current_depth + 1)

    traverse(node_id, 0)
    return {"nodes": list(visited_nodes.values()), "edges": edges_out}


def find_path(source_id: str, target_id: str) -> list[dict] | None:
    if source_id == target_id:
        node = get_node(source_id)
        return [node] if node else None

    queue: deque[list[str]] = deque([[source_id]])
    visited = {source_id}

    while queue:
        path = queue.popleft()
        current = path[-1]
        with get_connection() as conn:
            rows = conn.execute(
                "SELECT * FROM edges WHERE source_id = ? OR target_id = ?", (current, current)
            ).fetchall()
        for row in rows:
            next_id = row["target_id"] if row["source_id"] == current else row["source_id"]
            if next_id == target_id:
                full_ids = path + [next_id]
                return [n for nid in full_ids if (n := get_node(nid))]
            if next_id not in visited:
                visited.add(next_id)
                queue.append(path + [next_id])
    return None


# ── Aggregation ───────────────────────────────────────────────────────────────

def aggregate(node_type: str, field: str, operation: str) -> dict:
    nodes = get_nodes_by_type(node_type)
    raw_values = [n["properties"].get(field) for n in nodes if n["properties"].get(field) is not None]
    numeric = []
    for v in raw_values:
        try:
            numeric.append(float(v))
        except (ValueError, TypeError):
            pass

    result: Any = None
    if operation == "count":
        result = len(raw_values)
    elif operation == "list":
        result = raw_values
    elif numeric:
        if operation == "sum":
            result = sum(numeric)
        elif operation == "avg":
            result = round(sum(numeric) / len(numeric), 4)
        elif operation == "min":
            result = min(numeric)
        elif operation == "max":
            result = max(numeric)

    return {
        "node_type": node_type,
        "field": field,
        "operation": operation,
        "result": result,
        "sample_size": len(raw_values),
    }


# ── Schema introspection ──────────────────────────────────────────────────────

def get_schema() -> dict:
    with get_connection() as conn:
        node_types = [r[0] for r in conn.execute("SELECT DISTINCT type FROM nodes").fetchall()]
        schema: dict[str, Any] = {"node_types": {}, "relationship_patterns": []}

        for nt in node_types:
            sample = conn.execute(
                "SELECT properties FROM nodes WHERE type = ? LIMIT 1", (nt,)
            ).fetchone()
            count = conn.execute(
                "SELECT COUNT(*) FROM nodes WHERE type = ?", (nt,)
            ).fetchone()[0]
            if sample:
                props = json.loads(sample[0])
                schema["node_types"][nt] = {"fields": list(props.keys()), "count": count}

        rows = conn.execute("""
            SELECT e.relationship,
                   n1.type  AS source_type,
                   n2.type  AS target_type,
                   COUNT(*) AS cnt
            FROM   edges e
            JOIN   nodes n1 ON e.source_id = n1.id
            JOIN   nodes n2 ON e.target_id = n2.id
            GROUP  BY e.relationship, n1.type, n2.type
        """).fetchall()
        for row in rows:
            schema["relationship_patterns"].append({
                "relationship": row[0],
                "source_type": row[1],
                "target_type": row[2],
                "count": row[3],
            })

    return schema
