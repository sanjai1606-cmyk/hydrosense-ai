"""
Database Engine & Session Dependency.
Supports SQLite for lightweight local development and PostgreSQL for production.
"""
from sqlalchemy import create_engine
from sqlalchemy.orm import declarative_base, sessionmaker, Session
from backend.app.core.config import settings
from typing import Generator

# SQLite requires check_same_thread=False when used across multiple FastAPI async threads
connect_args = {}
if settings.DATABASE_URL.startswith("sqlite"):
    connect_args = {"check_same_thread": False}

engine = create_engine(
    settings.DATABASE_URL,
    connect_args=connect_args,
    echo=False,  # Set to True if you want to inspect raw SQL queries in console
)

SessionLocal = sessionmaker(
    autocommit=False,
    autoflush=False,
    bind=engine,
)

Base = declarative_base()


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that yields a database session per request
    and guarantees safe cleanup/close after request completion.
    """
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
