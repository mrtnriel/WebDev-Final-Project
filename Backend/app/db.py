import os
from contextlib import contextmanager
from flask import current_app

try:
    import psycopg2
    from psycopg2 import pool
    from psycopg2.extras import RealDictCursor
    PSYCOPG2_AVAILABLE = True
except ImportError:
    PSYCOPG2_AVAILABLE = False
    RealDictCursor = None

_connection_pool = None
_direct_connections = set()

def init_db_pool(app):
    """Initialize Neon PostgreSQL connection pool."""
    global _connection_pool
    if not PSYCOPG2_AVAILABLE:
        app.logger.warning("psycopg2 is not installed. Run 'pip install psycopg2-binary' to enable database connection.")
        return

    database_url = app.config.get('DATABASE_URL')
    if not database_url:
        app.logger.warning("DATABASE_URL is not set. Database connections will fail until configured.")
        return

    try:
        _connection_pool = psycopg2.pool.ThreadedConnectionPool(
            minconn=1,
            maxconn=10,
            dsn=database_url
        )
        app.logger.info("Neon PostgreSQL connection pool initialized successfully.")
    except Exception as e:
        app.logger.error(f"Failed to initialize Neon connection pool: {e}")
        _connection_pool = None

def get_db_connection():
    """Borrow a connection from the pool, validating that Neon hasn't closed the idle socket."""
    global _connection_pool
    database_url = current_app.config.get('DATABASE_URL')
    
    if not database_url:
        raise RuntimeError("DATABASE_URL is not configured in .env.")
        
    if _connection_pool is None:
        conn = psycopg2.connect(database_url)
        _direct_connections.add(id(conn))
        return conn

    try:
        conn = _connection_pool.getconn()
    except Exception:
        # Fallback to direct connection if pool exhausted
        conn = psycopg2.connect(database_url)
        _direct_connections.add(id(conn))
        return conn

    # Check if connection was closed by server
    is_dead = (conn.closed != 0)
    if not is_dead:
        try:
            # Lightweight ping to verify socket is open
            with conn.cursor() as test_cur:
                test_cur.execute("SELECT 1;")
            conn.rollback()
        except Exception:
            is_dead = True

    if is_dead:
        try:
            _connection_pool.putconn(conn, close=True)
        except Exception:
            pass
        conn = psycopg2.connect(database_url)
        _direct_connections.add(id(conn))

    return conn

def release_db_connection(conn):
    """Safely return connection to pool or close if direct/disconnected."""
    global _connection_pool
    if conn is None:
        return
    conn_id = id(conn)
    if conn_id in _direct_connections:
        _direct_connections.discard(conn_id)
        try:
            if conn.closed == 0:
                conn.close()
        except Exception:
            pass
        return
    try:
        if conn.closed != 0:
            if _connection_pool:
                _connection_pool.putconn(conn, close=True)
        else:
            if _connection_pool:
                _connection_pool.putconn(conn)
            else:
                conn.close()
    except Exception:
        try:
            conn.close()
        except Exception:
            pass

@contextmanager
def get_db_cursor(commit=False):
    """
    Context manager providing a RealDictCursor with automatic transaction handling
    and reconnection resilience for Neon serverless PostgreSQL.
    """
    conn = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(cursor_factory=RealDictCursor)
        yield cursor
        if commit:
            conn.commit()
    except Exception as e:
        if conn and conn.closed == 0:
            try:
                conn.rollback()
            except Exception:
                pass
        raise e
    finally:
        if conn:
            release_db_connection(conn)
