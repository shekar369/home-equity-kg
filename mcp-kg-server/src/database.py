import sqlite3
import json
import os
from pathlib import Path

DB_PATH = Path(os.getenv("DB_PATH", "./data/home_equity.db"))


def get_connection() -> sqlite3.Connection:
    DB_PATH.parent.mkdir(parents=True, exist_ok=True)
    conn = sqlite3.connect(str(DB_PATH))
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db() -> None:
    with get_connection() as conn:
        conn.executescript("""
            CREATE TABLE IF NOT EXISTS nodes (
                id          TEXT PRIMARY KEY,
                type        TEXT NOT NULL,
                properties  TEXT NOT NULL DEFAULT '{}',
                created_at  TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE TABLE IF NOT EXISTS edges (
                id           TEXT PRIMARY KEY,
                source_id    TEXT NOT NULL REFERENCES nodes(id),
                target_id    TEXT NOT NULL REFERENCES nodes(id),
                relationship TEXT NOT NULL,
                properties   TEXT NOT NULL DEFAULT '{}',
                created_at   TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            );
            CREATE INDEX IF NOT EXISTS idx_nodes_type      ON nodes(type);
            CREATE INDEX IF NOT EXISTS idx_edges_source    ON edges(source_id);
            CREATE INDEX IF NOT EXISTS idx_edges_target    ON edges(target_id);
            CREATE INDEX IF NOT EXISTS idx_edges_rel       ON edges(relationship);
        """)


def node_exists(node_id: str) -> bool:
    with get_connection() as conn:
        return conn.execute(
            "SELECT 1 FROM nodes WHERE id = ?", (node_id,)
        ).fetchone() is not None


def insert_node(node_id: str, node_type: str, properties: dict) -> None:
    with get_connection() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO nodes (id, type, properties) VALUES (?, ?, ?)",
            (node_id, node_type, json.dumps(properties)),
        )


def insert_edge(
    edge_id: str,
    source_id: str,
    target_id: str,
    relationship: str,
    properties: dict | None = None,
) -> None:
    with get_connection() as conn:
        conn.execute(
            "INSERT OR IGNORE INTO edges (id, source_id, target_id, relationship, properties) "
            "VALUES (?, ?, ?, ?, ?)",
            (edge_id, source_id, target_id, relationship, json.dumps(properties or {})),
        )
