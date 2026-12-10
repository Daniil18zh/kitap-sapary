"""База данных SQLite: один файл kitap.db, без отдельного сервера.

Таблицы:
  groups      — класс или семья (группа совместного чтения)
  users       — ученики, учителя и родители (role=parent)
  families, family_notes — «Семья»: общая книга и записки к главам
  progress    — какие главы открыты/пройдены, индекс доверия
  attempts    — каждая попытка проверки (для учителя и анти-списывания)
  packs       — банк вопросов к главе (генерирует ИИ, одобряет учитель)
  achievements, reactions, battles, battle_players — значки, реакции на полях, битвы
"""
import json
import os
import sqlite3
from pathlib import Path

DB_PATH = Path(os.getenv("KITAP_DB") or Path(__file__).resolve().parent.parent / "kitap.db")

SCHEMA = """
CREATE TABLE IF NOT EXISTS groups (
  id INTEGER PRIMARY KEY, name TEXT NOT NULL, school TEXT DEFAULT '', kind TEXT DEFAULT 'class',
  weekly_goal INTEGER DEFAULT 0
);
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY, nick TEXT NOT NULL, group_id INTEGER REFERENCES groups(id),
  role TEXT DEFAULT 'student', lang TEXT DEFAULT 'ru', interests TEXT DEFAULT '[]',
  points INTEGER DEFAULT 0, tokens INTEGER DEFAULT 0, streak INTEGER DEFAULT 0,
  best_streak INTEGER DEFAULT 0, last_read_date TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS progress (
  user_id INTEGER, book_id TEXT, chapter_n INTEGER, status TEXT DEFAULT 'unlocked',
  mode TEXT DEFAULT 'app', read_seconds INTEGER DEFAULT 0, trust INTEGER DEFAULT 0,
  points INTEGER DEFAULT 0, prediction TEXT, emotion TEXT, passed_at TEXT,
  PRIMARY KEY (user_id, book_id, chapter_n)
);
CREATE TABLE IF NOT EXISTS attempts (
  id INTEGER PRIMARY KEY, user_id INTEGER, book_id TEXT, chapter_n INTEGER,
  trust INTEGER, passed INTEGER, details TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS packs (
  book_id TEXT, chapter_n INTEGER, data TEXT, approved INTEGER DEFAULT 0, source TEXT,
  PRIMARY KEY (book_id, chapter_n)
);
CREATE TABLE IF NOT EXISTS achievements (
  user_id INTEGER, code TEXT, at TEXT DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY (user_id, code)
);
CREATE TABLE IF NOT EXISTS reactions (
  user_id INTEGER, book_id TEXT, chapter_n INTEGER, para INTEGER, emoji TEXT,
  PRIMARY KEY (user_id, book_id, chapter_n, para)
);
CREATE TABLE IF NOT EXISTS battles (
  code TEXT PRIMARY KEY, book_id TEXT, chapter_n INTEGER, questions TEXT,
  state TEXT DEFAULT 'lobby', q_index INTEGER DEFAULT -1, q_started REAL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS tickets (
  id INTEGER PRIMARY KEY, user_id INTEGER, prize_id TEXT, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS quote_answers (
  user_id INTEGER, day TEXT, tries INTEGER DEFAULT 0, solved INTEGER DEFAULT 0, PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS families (
  id INTEGER PRIMARY KEY, code TEXT UNIQUE NOT NULL, name TEXT NOT NULL,
  book_id TEXT DEFAULT 'kapitanskaya-dochka', weekly_goal INTEGER DEFAULT 0, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS family_notes (
  id INTEGER PRIMARY KEY, family_id INTEGER, user_id INTEGER, book_id TEXT, chapter_n INTEGER,
  text TEXT DEFAULT '', emoji TEXT DEFAULT '', created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS family_quests (
  id INTEGER PRIMARY KEY, family_id INTEGER, kid_id INTEGER, from_id INTEGER, book_id TEXT, chapter_n INTEGER,
  question TEXT, answer TEXT DEFAULT '', reaction TEXT DEFAULT '', status TEXT DEFAULT 'asked',
  created TEXT DEFAULT CURRENT_TIMESTAMP, answered_at TEXT, done_at TEXT,
  UNIQUE (kid_id, book_id, chapter_n)
);
CREATE TABLE IF NOT EXISTS sessions (
  token TEXT PRIMARY KEY, user_id INTEGER, created TEXT DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS battle_players (
  code TEXT, nick TEXT, score INTEGER DEFAULT 0, answers TEXT DEFAULT '{}', PRIMARY KEY (code, nick)
);
"""


def connect() -> sqlite3.Connection:
    con = sqlite3.connect(DB_PATH, check_same_thread=False)
    con.row_factory = sqlite3.Row
    con.execute("PRAGMA foreign_keys = ON")
    # встроенный lower() в SQLite понимает только латиницу — заменяем на питоновский (кириллица, казахские буквы)
    con.create_function("lower", 1, lambda x: x.lower() if isinstance(x, str) else x, deterministic=True)
    return con


def init() -> None:
    with connect() as con:
        con.executescript(SCHEMA)
        # новые поля для «Семьи» — добавляем в старую базу, не теряя данные
        cols = {r[1] for r in con.execute("PRAGMA table_info(users)")}
        if "family_id" not in cols:
            con.execute("ALTER TABLE users ADD COLUMN family_id INTEGER")
        if "relation" not in cols:
            con.execute("ALTER TABLE users ADD COLUMN relation TEXT")
        if "pin_hash" not in cols:  # ПИН для входа (хранится только «отпечаток»)
            con.execute("ALTER TABLE users ADD COLUMN pin_hash TEXT")


def one(sql: str, *args) -> dict | None:
    with connect() as con:
        row = con.execute(sql, args).fetchone()
        return dict(row) if row else None


def all_(sql: str, *args) -> list[dict]:
    with connect() as con:
        return [dict(r) for r in con.execute(sql, args).fetchall()]


def run(sql: str, *args) -> int:
    """Выполнить INSERT/UPDATE, вернуть id новой строки."""
    with connect() as con:
        cur = con.execute(sql, args)
        return cur.lastrowid


def dumps(x) -> str:
    return json.dumps(x, ensure_ascii=False)
