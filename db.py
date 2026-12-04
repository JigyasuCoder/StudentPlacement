"""
Campus Placement & Internship Management System
File: db.py
Description:
    Raw MySQL 8 database connectivity layer using mysql-connector-python.
    NO ORM is used — all database operations execute explicit, parameterized
    SQL statements (%s placeholders) to prevent SQL injection and demonstrate
    relational DBMS concepts clearly.
"""

import os
import mysql.connector
from mysql.connector import pooling
from dotenv import load_dotenv

# Load environment variables from .env if present
load_dotenv()

_pool = None


def get_pool() -> pooling.MySQLConnectionPool:
    """
    Lazily initializes and returns a MySQL connection pool.
    Using a pool avoids the overhead of opening a new TCP connection per request.
    """
    global _pool
    if _pool is None:
        _pool = pooling.MySQLConnectionPool(
            pool_name="campus_placement_pool",
            pool_size=8,
            pool_reset_session=True,
            host=os.getenv("DB_HOST", "127.0.0.1"),
            port=int(os.getenv("DB_PORT", "3306")),
            user=os.getenv("DB_USER", "root"),
            password=os.getenv("DB_PASSWORD", ""),
            database=os.getenv("DB_NAME", "campus_placement_db"),
            charset="utf8mb4",
            collation="utf8mb4_unicode_ci",
            autocommit=False,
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
