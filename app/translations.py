"""Книги на языке интерфейса (рус / қаз).

Как устроено (просто):
  * Оригиналы книг лежат в data/books/<id>.json — их читает проверка чтения, она всегда идёт по оригиналу.
  * Переводы книжных данных лежат в data/translations/<lang>.json: названия, авторы, описания, названия глав
    и краткое изложение каждой главы (summary).
  * Полный перевод текста главы можно положить в data/books_<lang>/<id>.json (тот же формат, что и оригинал).
    Если его нет — показываем оригинал и честно пишем об этом (fallback), а на нужном языке даём краткое изложение.
Русский — язык оригинала: для lang="ru" данные отдаются как есть.
"""
from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"
LANGS = {"ru", "kk"}


def norm(lang: str | None) -> str:
    return lang if lang in LANGS else "ru"


@lru_cache(maxsize=4)
def _tr(lang: str) -> dict:
    f = DATA / "translations" / f"{lang}.json"
    return json.loads(f.read_text("utf-8")) if f.exists() else {}


@lru_cache(maxsize=16)
def _full_text(lang: str, book_id: str) -> dict | None:
    f = DATA / f"books_{lang}" / f"{book_id}.json"
    return json.loads(f.read_text("utf-8")) if f.exists() else None


def tag(t: str, lang: str) -> str:
    return _tr(lang).get("tags", {}).get(t, t) if lang != "ru" else t


def catalog_item(b: dict, lang: str) -> dict:
    """Карточка каталога: название, автор, описание и темы на нужном языке (если перевода нет — оригинал)."""
    lang = norm(lang)
    if lang == "ru":
        return b
    tr = _tr(lang).get("catalog", {}).get(b["id"], {})
    out = b | {k: tr[k] for k in ("title", "author", "about") if k in tr}
    if "tags" in b:
        out["tags"] = [tag(t, lang) for t in b["tags"]]
    return out


def book_item(b: dict, lang: str) -> dict:
    """Книга из приложения (список глав без текста): переводим название, автора и названия глав."""
    lang = norm(lang)
    if lang == "ru":
        return b
    tr = _tr(lang).get("books", {}).get(b["id"], {})
    chs = tr.get("chapters", {})
    out = b | {k: tr[k] for k in ("title", "author") if k in tr}
    out["chapters"] = [c | ({"title": chs[str(c["n"])]["title"]} if str(c["n"]) in chs else {}) for c in b["chapters"]]
    return out


def chapter(book_id: str, ch: dict, lang: str) -> dict:
    """Глава для читалки. Возвращает текст на нужном языке, если он есть, иначе оригинал + пометку fallback.
    text_lang — язык показанного текста; summary — краткое изложение на языке интерфейса (может отсутствовать)."""
    lang = norm(lang)
    if lang == "ru":
        return ch | {"text_lang": "ru", "fallback": False, "summary": None}
    tr = _tr(lang).get("books", {}).get(book_id, {}).get("chapters", {}).get(str(ch["n"]), {})
    full = _full_text(lang, book_id)
    full_ch = next((c for c in (full or {}).get("chapters", []) if c["n"] == ch["n"]), None)
    out = ch | {"title": tr.get("title", ch["title"]), "summary": tr.get("summary")}
    if full_ch and full_ch.get("paragraphs"):
        return out | {"paragraphs": full_ch["paragraphs"], "original": ch["paragraphs"], "text_lang": lang, "fallback": False}
    return out | {"text_lang": "ru", "fallback": True}


def chapter_title(book_id: str, n: int, title: str, lang: str) -> str:
    lang = norm(lang)
    if lang == "ru":
        return title
    return _tr(lang).get("books", {}).get(book_id, {}).get("chapters", {}).get(str(n), {}).get("title", title)
