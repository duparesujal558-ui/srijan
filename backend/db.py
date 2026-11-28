"""SQLite storage for artisans, products and certificates (free, zero-setup)."""
import os
import sqlite3
from contextlib import contextmanager

DB_PATH = os.environ.get("KP_DB", os.path.join(os.path.dirname(__file__), "srijan.db"))

SCHEMA = """
CREATE TABLE IF NOT EXISTS artisans (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    craft TEXT NOT NULL,
    village TEXT,
    district TEXT,
    state TEXT,
    phone TEXT,
    bio TEXT,
    language TEXT DEFAULT 'en',
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    artisan_id TEXT NOT NULL REFERENCES artisans(id),
    title TEXT NOT NULL,
    craft TEXT,
    materials TEXT,
    making_process TEXT,
    days_to_make INTEGER,
    price_inr INTEGER,
    image_path TEXT NOT NULL,
    image_sha256 TEXT NOT NULL,
    image_phash TEXT NOT NULL,
    created_at TEXT NOT NULL
);
CREATE TABLE IF NOT EXISTS certificates (
    id TEXT PRIMARY KEY,
    product_id TEXT NOT NULL REFERENCES products(id),
    payload TEXT NOT NULL,
    signature TEXT NOT NULL,
    issued_at TEXT NOT NULL,
    scans INTEGER DEFAULT 0,
    revoked INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS checks (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    source TEXT,
    verdict TEXT,
    score REAL,
    created_at TEXT NOT NULL
);
"""


def init_db():
    with conn() as c:
        c.executescript(SCHEMA)


@contextmanager
def conn():
    c = sqlite3.connect(DB_PATH)
    c.row_factory = sqlite3.Row
    try:
        yield c
        c.commit()
    finally:
        c.close()


def row(r):
    return dict(r) if r else None
