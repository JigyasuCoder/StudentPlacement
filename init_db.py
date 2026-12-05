"""
Campus Placement & Internship Management System
File: init_db.py
Description:
    Executes schema.sql, features.sql, and seed.sql in order against any
    MySQL 8 database (local or Railway).
    Supports `--if-empty` for safe automatic startup initialization on Railway
    without overwriting existing data on subsequent restarts.
Usage:
    python init_db.py              # Always (re)initialize database
    python init_db.py --if-empty   # Initialize only if tables do not exist yet
"""

import os
import sys
import threading
import mysql.connector
from db import get_db_config

_init_lock = threading.Lock()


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


def is_already_initialized(cursor, db_name: str) -> bool:
    cursor.execute(
        """
        SELECT COUNT(*)
        FROM information_schema.tables
        WHERE table_schema = %s AND table_name = 'Student'
        """,
        (db_name,),
    )
    row = cursor.fetchone()
    return bool(row and row[0] > 0)


def ensure_initialized(force: bool = False) -> bool:
    """
    Initialize schema.sql, features.sql, and seed.sql if the target database
    or Student table does not exist yet (or always when force=True).
    Returns True if initialization ran, False if already initialized.
    """
    with _init_lock:
        cfg = get_db_config(include_database=False)
        target_db = get_db_config(include_database=True)["database"]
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
            if not force and is_already_initialized(cursor, target_db):
                return False

            base_dir = os.path.dirname(os.path.abspath(__file__))
            for filename in ("schema.sql", "features.sql", "seed.sql"):
                path = os.path.join(base_dir, filename)
                count = run_sql_file(cursor, path)
                print(f"[init_db] Executed {filename}: {count} statement(s).")
            return True
        finally:
            cursor.close()
            conn.close()


def main():
    if_empty = "--if-empty" in sys.argv
    cfg = get_db_config(include_database=False)
    print(f"Connecting to MySQL at {cfg['host']}:{cfg['port']} as {cfg['user']}...")
    try:
        ran = ensure_initialized(force=not if_empty)
        if ran:
            print("Database initialization complete!")
        else:
            print("Database already initialized; skipping.")
    except mysql.connector.Error as err:
        if if_empty:
            print(f"[init_db] Skipping auto-init (MySQL not ready yet): {err}")
            return
        raise


if __name__ == "__main__":
    main()
