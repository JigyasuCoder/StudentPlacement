"""
Campus Placement & Internship Management System
File: db.py
Description:
    Raw MySQL 8 database connectivity layer using mysql-connector-python.
    NO ORM is used — all database operations execute explicit, parameterized
    SQL statements (%s placeholders) to prevent SQL injection and demonstrate
    relational DBMS concepts clearly.
    Supports both local .env variables (DB_HOST, DB_PORT, DB_USER, DB_PASSWORD,
    DB_NAME) and Railway MySQL environment variables (MYSQL_URL or MYSQLHOST).
"""

import os
from urllib.parse import urlparse
import mysql.connector
from mysql.connector import pooling
from dotenv import load_dotenv

# Load environment variables from .env if present
load_dotenv()

_pool = None


def get_db_config(include_database: bool = True) -> dict:
    """
    Resolve MySQL connection settings from DB_* env vars, falling back to
    Railway's MYSQL_URL or MYSQLHOST/MYSQLPORT/MYSQLUSER/MYSQLPASSWORD/MYSQLDATABASE.
    """
    mysql_url = os.getenv("MYSQL_URL") or os.getenv("DATABASE_URL")
    db_host = os.getenv("DB_HOST", "").strip()
    if mysql_url and db_host in ("", "127.0.0.1", "localhost"):
        parsed = urlparse(mysql_url)
        cfg = {
            "host": parsed.hostname or "127.0.0.1",
            "port": parsed.port or 3306,
            "user": parsed.username or "root",
            "password": parsed.password or "",
        }
        db_name = os.getenv("DB_NAME") or (parsed.path.lstrip("/") if parsed.path else "") or "campus_placement_db"
    else:
        cfg = {
            "host": os.getenv("DB_HOST") or os.getenv("MYSQLHOST") or "127.0.0.1",
            "port": int(os.getenv("DB_PORT") or os.getenv("MYSQLPORT") or "3306"),
            "user": os.getenv("DB_USER") or os.getenv("MYSQLUSER") or "root",
            "password": os.getenv("DB_PASSWORD") or os.getenv("MYSQLPASSWORD") or "",
        }
        db_name = os.getenv("DB_NAME") or os.getenv("MYSQLDATABASE") or "campus_placement_db"

    if include_database:
        cfg["database"] = db_name
    return cfg


def get_pool() -> pooling.MySQLConnectionPool:
    """
    Lazily initializes and returns a MySQL connection pool.
    Using a pool avoids the overhead of opening a new TCP connection per request.
    """
    global _pool
    if _pool is None:
        cfg = get_db_config(include_database=True)
        _pool = pooling.MySQLConnectionPool(
            pool_name="campus_placement_pool",
            pool_size=8,
            pool_reset_session=True,
            charset="utf8mb4",
            collation="utf8mb4_unicode_ci",
            autocommit=False,
            **cfg,
        )
    return _pool


def get_connection():
    """Borrow a connection from the pool."""
    return get_pool().get_connection()


def query_all(sql: str, params: tuple = ()) -> list[dict]:
    """
    Execute a parameterized SELECT query and return all rows as dictionaries.
    Always pass user inputs via `params` tuple, never via string formatting.
    """
    conn = get_connection()
    cursor = None
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(sql, params)
        return cursor.fetchall()
    finally:
        if cursor is not None:
            cursor.close()
        conn.close()


def query_one(sql: str, params: tuple = ()) -> dict | None:
    """Execute a parameterized SELECT query and return a single row (or None)."""
    conn = get_connection()
    cursor = None
    try:
        cursor = conn.cursor(dictionary=True)
        cursor.execute(sql, params)
        return cursor.fetchone()
    finally:
        if cursor is not None:
            cursor.close()
        conn.close()


def execute_write(sql: str, params: tuple = ()) -> int:
    """
    Execute a single parameterized INSERT, UPDATE, or DELETE statement.
    Commits on success and rolls back on error (e.g., trigger SIGNAL SQLSTATE).
    Returns cursor.lastrowid for INSERTs or affected row count.
    """
    conn = get_connection()
    cursor = None
    try:
        cursor = conn.cursor()
        cursor.execute(sql, params)
        conn.commit()
        return cursor.lastrowid if cursor.lastrowid else cursor.rowcount
    except mysql.connector.Error:
        conn.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
        conn.close()


def call_stored_proc(proc_name: str, args: tuple = ()) -> None:
    """
    Invoke a MySQL stored procedure (e.g., accept_offer) safely.
    The stored procedure itself manages START TRANSACTION / COMMIT / ROLLBACK,
    and we also commit/rollback at the connector level for session consistency.
    """
    conn = get_connection()
    cursor = None
    try:
        cursor = conn.cursor()
        cursor.callproc(proc_name, args)
        conn.commit()
    except mysql.connector.Error:
        conn.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
        conn.close()
