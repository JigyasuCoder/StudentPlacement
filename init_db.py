"""
Campus Placement & Internship Management System
File: init_db.py
Description:
    Convenience script to execute schema.sql, features.sql, and seed.sql in
    order against any MySQL 8 database (local or Railway) without needing the
    `mysql` CLI binary installed. Reads connection details from .env / env vars.
Usage:
    python init_db.py
"""

import os
import mysql.connector
from db import get_db_config


def split_sql_statements(sql_text: str) -> list[str]:
    """
    Parse a MySQL script respecting `DELIMITER $$` blocks (triggers,
    procedures, functions) and skipping single-line `--` comments.
    """
    statements: list[str] = []
    delimiter = ";"
    buffer: list[str] = []

    for raw_line in sql_text.splitlines():
        stripped = raw_line.strip()
        if not stripped or stripped.startswith("--"):
            continue

        if stripped.upper().startswith("DELIMITER "):
            delimiter = stripped.split(None, 1)[1].strip()
            continue

        buffer.append(raw_line)
        joined = "\n".join(buffer).rstrip()

        if joined.endswith(delimiter):
            stmt = joined[: -len(delimiter)].strip()
            if stmt:
                statements.append(stmt)
            buffer = []

    leftover = "\n".join(buffer).strip()
    if leftover:
        statements.append(leftover)

    return statements


def run_sql_file(cursor, filepath: str) -> int:
    with open(filepath, "r", encoding="utf-8") as f:
        sql_text = f.read()
    statements = split_sql_statements(sql_text)
    for stmt in statements:
        cursor.execute(stmt)
    return len(statements)


def main():
    # Connect without specifying database first so schema.sql can CREATE DATABASE
    cfg = get_db_config(include_database=False)
    print(f"Connecting to MySQL at {cfg['host']}:{cfg['port']} as {cfg['user']}...")

    conn = mysql.connector.connect(
        host=cfg["host"],
        port=cfg["port"],
        user=cfg["user"],
        password=cfg["password"],
        charset="utf8mb4",
        collation="utf8mb4_unicode_ci",
        autocommit=True,
    )
    cursor = conn.cursor()

    try:
        base_dir = os.path.dirname(os.path.abspath(__file__))
        for filename in ("schema.sql", "features.sql", "seed.sql"):
            path = os.path.join(base_dir, filename)
            count = run_sql_file(cursor, path)
            print(f"Executed {filename}: {count} SQL statement(s) succeeded.")
        print("Database initialization complete!")
    finally:
        cursor.close()
        conn.close()


if __name__ == "__main__":
    main()
