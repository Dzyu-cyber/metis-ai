import json
import sqlite3

from pathlib import Path
from typing import Any


BASE_DIR = Path(__file__).resolve().parents[2]
DATABASE_PATH = BASE_DIR / "data" / "metis_embeddings.sqlite3"


def get_connection():
    DATABASE_PATH.parent.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row

    return connection


def initialize_database():
    with get_connection() as connection:
        connection.execute("""
            CREATE TABLE IF NOT EXISTS product_embeddings (
                product_id INTEGER PRIMARY KEY,
                document TEXT NOT NULL,
                content_hash TEXT NOT NULL,
                metadata TEXT NOT NULL,
                embedding TEXT,
                updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
            )
        """)

        connection.commit()


def get_product_hashes() -> dict[int, str]:
    initialize_database()

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT product_id, content_hash
            FROM product_embeddings
        """).fetchall()

    return {
        row["product_id"]: row["content_hash"]
        for row in rows
    }


def save_product(
    product_id: int,
    document: str,
    content_hash: str,
    metadata: dict[str, Any],
    embedding: list[float] | None = None
):
    initialize_database()

    embedding_json = (
        json.dumps(embedding)
        if embedding is not None
        else None
    )

    metadata_json = json.dumps(metadata)

    with get_connection() as connection:
        connection.execute("""
            INSERT INTO product_embeddings (
                product_id,
                document,
                content_hash,
                metadata,
                embedding
            )
            VALUES (?, ?, ?, ?, ?)

            ON CONFLICT(product_id) DO UPDATE SET
                document = excluded.document,
                content_hash = excluded.content_hash,
                metadata = excluded.metadata,
                embedding = COALESCE(
                    excluded.embedding,
                    product_embeddings.embedding
                ),
                updated_at = CURRENT_TIMESTAMP
        """, (
            product_id,
            document,
            content_hash,
            metadata_json,
            embedding_json
        ))

        connection.commit()


def get_index_status() -> dict:
    initialize_database()

    with get_connection() as connection:
        row = connection.execute("""
            SELECT
                COUNT(*) AS total_products,
                SUM(
                    CASE WHEN embedding IS NOT NULL
                    THEN 1 ELSE 0 END
                ) AS embedded_products,
                MAX(updated_at) AS last_updated
            FROM product_embeddings
        """).fetchone()

    return {
        "total_products": row["total_products"] or 0,
        "embedded_products": row["embedded_products"] or 0,
        "last_updated": row["last_updated"]
    }


def get_all_products() -> list[dict]:
    initialize_database()

    with get_connection() as connection:
        rows = connection.execute("""
            SELECT
                product_id,
                document,
                content_hash,
                metadata,
                embedding,
                updated_at
            FROM product_embeddings
            WHERE embedding IS NOT NULL
        """).fetchall()

    return [
        {
            "product_id": row["product_id"],
            "document": row["document"],
            "content_hash": row["content_hash"],
            "metadata": json.loads(row["metadata"]),
            "embedding": json.loads(row["embedding"]),
            "updated_at": row["updated_at"]
        }
        for row in rows
    ]
