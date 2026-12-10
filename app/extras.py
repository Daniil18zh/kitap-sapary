"""Дополнительные функции: подбор книг, цитата дня, призы за жетоны, кабинет учителя."""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import random
import re

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import books, checker, db, game, translations
from app.ai import AIUnavailable, ai

router = APIRouter(prefix="/api")


# ---------------- подбор книг по интересам ----------------
REC_SCHEMA = {"type": "object", "properties": {"picks": {"type": "array", "items": {"type": "object", "properties": {
    "id": {"type": "string"}, "why": {"type": "string", "description": "1 предложение, почему зацепит именно его"}},
    "required": ["id", "why"], "additionalProperties": False}}}, "required": ["picks"], "additionalProperties": False}


@router.get("/recommend/{uid}")
def recommend(uid: int, lang: str = "ru"):
    u = db.one("SELECT * FROM users WHERE id=?", uid)
    if not u:
        raise HTTPException(404, "Нет пользователя")
    interests = set(json.loads(u["interests"] or "[]"))
    cat = books.catalog()
    # 1) наш алгоритм: совпадение тегов с интересами + близость к классу
    for b in cat:
        b["score"] = 2 * len(interests & set(b["tags"])) - abs(b["grade"] - 8) * 0.3
    top = sorted(cat, key=lambda b: -b["score"])[:3]
    for b in top:
        common = interests & set(b["tags"])
        b["why"] = f"Тебе интересно: {', '.join(common)}" if common else "Популярно у твоих сверстников"
        b["common"] = sorted(common)  # интерфейс сам напишет «Тебе интересно: …» на нужном языке
        b["ai_why"] = False
    # 2) ИИ (если доступен) пишет живое объяснение «почему зацепит»
    if "claude" in ai.providers():
        try:
            prompt = (f"Интересы ученика: {', '.join(interests) or 'не указаны'}. Книги: "
                      + "; ".join(f"{b['id']}: {b['title']} — {b['about']}" for b in top))
            res, _ = ai.json(prompt, REC_SCHEMA, "Ты библиотекарь, который умеет заинтересовать подростка. "
                                                 "Пиши коротко, живо, без спойлеров.", 800)
            why = {p["id"]: p["why"] for p in res["picks"]}
            for b in top:
                if b["id"] in why:
                    b["why"], b["ai_why"] = why[b["id"]], True
        except AIUnavailable:
            pass
    return [translations.catalog_item(b, lang) | ({"why": b["why"]} if b["ai_why"] else {}) for b in top]


@router.get("/catalog")
def catalog_list(lang: str = "ru"):
    """Каталог школьной программы (без текстов) — для подписей к обложкам."""
    return [{k: b[k] for k in ("id", "title", "author", "lang", "grade", "tags", "about", "hosted") if k in b} for b in map(lambda x: translations.catalog_item(x, lang), books.catalog())]


# ---------------- цитата дня (как Wordle: одна загадка на всех) ----------------
def quote_of_day(day: dt.date) -> dict:
    seed = int(hashlib.md5(day.isoformat().encode()).hexdigest(), 16)
    rnd = random.Random(seed)
    book = rnd.choice([b for b in books.hosted() if len(b["chapters"]) >= 4])
    full = books.get(book["id"])
    ch = rnd.choice(full["chapters"])
    sentences = [s for p in ch["paragraphs"] for s in re.split(r"(?<=[.!?…])\s+", p) if 40 < len(s) < 160]
    quote = rnd.choice(sentences)
    others = rnd.sample([c for c in full["chapters"] if c["n"] != ch["n"]], k=3)
    options = [c["title"] for c in others] + [ch["title"]]
    rnd.shuffle(options)
    return {"day": day.isoformat(), "book": full["title"], "book_id": full["id"], "quote": quote, "options": options,
            "option_n": [next(c["n"] for c in full["chapters"] if c["title"] == o) for o in options],
            "answer": options.index(ch["title"])}


@router.get("/quote/{uid}")
def quote_get(uid: int, lang: str = "ru"):
    q = quote_of_day(dt.date.today())
    st = db.one("SELECT * FROM quote_answers WHERE user_id=? AND day=?", uid, q["day"]) or {"tries": 0, "solved": 0}
    # цитата — из оригинала; название книги и варианты-главы показываем на языке интерфейса
    book = translations.book_item({"id": q["book_id"], "title": q["book"], "chapters": []}, lang)["title"]
    options = [translations.chapter_title(q["book_id"], n, o, lang) for n, o in zip(q["option_n"], q["options"])]
    return {"day": q["day"], "book": book, "quote": q["quote"], "options": options, "tries": st["tries"], "solved": st["solved"]}


class QuoteAnswer(BaseModel):
    choice: int


@router.post("/quote/{uid}")
def quote_answer(uid: int, body: QuoteAnswer):
    q = quote_of_day(dt.date.today())
    st = db.one("SELECT * FROM quote_answers WHERE user_id=? AND day=?", uid, q["day"])
    if st and (st["solved"] or st["tries"] >= 3):
        return {"ok": bool(st["solved"]), "done": True, "tries": st["tries"]}
    ok = body.choice == q["answer"]
    tries = (st["tries"] if st else 0) + 1
    db.run("INSERT OR REPLACE INTO quote_answers VALUES (?,?,?,?)", uid, q["day"], tries, int(ok))
    if ok:
        db.run("UPDATE users SET points=points+? WHERE id=?", 4 - tries, uid)
    return {"ok": ok, "done": ok or tries >= 3, "tries": tries,
            "answer": q["answer"] if (ok or tries >= 3) else None}


# ---------------- призы за жетоны ----------------
PRIZES = [
    {"id": "book", "title": "Книга на выбор", "partner": "Книжный магазин-партнёр", "cost": 3},
    {"id": "cinema", "title": "Кино всем классом", "partner": "Кинотеатр-партнёр", "cost": 5},
    {"id": "meet", "title": "Встреча с писателем", "partner": "Городская библиотека", "cost": 2},
    {"id": "merch", "title": "Худи «Кітап Сапары»", "partner": "Спонсор", "cost": 8},
]


@router.get("/prizes/{uid}")
def prizes(uid: int):
    mine = {r["prize_id"]: r["c"] for r in db.all_(
        "SELECT prize_id, COUNT(*) c FROM tickets WHERE user_id=? GROUP BY prize_id", uid)}
    total = {r["prize_id"]: r["c"] for r in db.all_("SELECT prize_id, COUNT(*) c FROM tickets GROUP BY prize_id")}
    return [p | {"my_tickets": mine.get(p["id"], 0), "all_tickets": total.get(p["id"], 0)} for p in PRIZES]


@router.post("/prizes/{uid}/{prize_id}")
def buy_ticket(uid: int, prize_id: str):
    prize = next((p for p in PRIZES if p["id"] == prize_id), None)
    u = db.one("SELECT tokens FROM users WHERE id=?", uid)
    if not prize or not u:
        raise HTTPException(404, "Не найдено")
    if u["tokens"] < prize["cost"]:
        raise HTTPException(400, f"Нужно {prize['cost']} жетона(ов) — читай дальше!")
    db.run("UPDATE users SET tokens=tokens-? WHERE id=?", prize["cost"], uid)
    db.run("INSERT INTO tickets(user_id, prize_id) VALUES (?,?)", uid, prize_id)
    return prizes(uid)


# ---------------- кабинет учителя ----------------
# Кабинет только для учителя: в запросе обязателен uid, сторож (auth.Guard) уже проверил, что это его аккаунт,
# а здесь проверяем роль и что класс — его. Ученик и родитель получают 403.
def require_teacher(uid: int | None, group_id: int | None = None) -> dict:
    u = db.one("SELECT id, role, group_id FROM users WHERE id=?", uid) if uid else None
    if not u or u["role"] != "teacher" or (group_id is not None and u["group_id"] != group_id):
        raise HTTPException(403, "Это раздел для учителя")
    return u


class TeacherAct(BaseModel):
    uid: int


@router.get("/teacher/{group_id}")
def teacher_class(group_id: int, uid: int | None = None):
    require_teacher(uid, group_id)
    g = db.one("SELECT * FROM groups WHERE id=?", group_id)
    if not g:
        raise HTTPException(404, "Класс не найден")
    students = db.all_("""
      SELECT u.id, u.nick, u.points, u.tokens, u.streak,
        COUNT(CASE WHEN p.status='passed' THEN 1 END) passed,
        ROUND(AVG(CASE WHEN p.status='passed' THEN p.trust END)) avg_trust
      FROM users u LEFT JOIN progress p ON p.user_id=u.id
      WHERE u.group_id=? AND u.role='student' GROUP BY u.id ORDER BY passed DESC""", group_id)
    flags = db.all_("""SELECT u.nick, a.book_id, a.chapter_n, a.trust, a.details, a.created FROM attempts a
                       JOIN users u ON u.id=a.user_id WHERE u.group_id=? ORDER BY a.id DESC LIMIT 30""", group_id)
    for f in flags:
        d = json.loads(f.pop("details"))
        f["flag"] = d.get("flag")
        f["open"] = d.get("open", {}).get("feedback")
    return {"group": g, "students": students, "attempts": flags,
            "league": next((r for r in game.league() if r["id"] == group_id), None)}


@router.get("/packs/{book_id}/{n}")
def pack_get(book_id: str, n: int):
    row = db.one("SELECT * FROM packs WHERE book_id=? AND chapter_n=?", book_id, n)
    if not row:
        return {"pack": None}
    pack = json.loads(row["data"])
    return {"pack": pack, "approved": bool(row["approved"]), "source": row["source"],
            "problems": checker.validate_pack(pack, book_id, n)}


@router.post("/packs/{book_id}/{n}/approve")
def pack_approve(book_id: str, n: int, body: TeacherAct):
    require_teacher(body.uid)
    db.run("UPDATE packs SET approved=1 WHERE book_id=? AND chapter_n=?", book_id, n)
    return pack_get(book_id, n)


@router.post("/packs/{book_id}/{n}/generate")
def pack_generate(book_id: str, n: int, body: TeacherAct):
    require_teacher(body.uid)
    try:
        books.chapter(book_id, n)
        return checker.generate_pack(book_id, n)
    except KeyError:
        raise HTTPException(404, "Нет такой главы")
    except AIUnavailable as e:
        raise HTTPException(503, f"ИИ недоступен: {e}")


class NewBook(BaseModel):
    uid: int
    title: str = Field(min_length=2, max_length=80)
    author: str = Field(max_length=60)
    lang: str = Field(default="ru", pattern="^(ru|kk)$")
    grade: int = Field(default=8, ge=1, le=11)
    text: str = Field(min_length=200)


@router.post("/books")
def add_book(body: NewBook):
    require_teacher(body.uid)
    try:
        b = books.add_book(body.title, body.author, body.lang, body.grade, body.text)
    except ValueError as e:
        raise HTTPException(400, str(e))
    return {"id": b["id"], "chapters": [{"n": c["n"], "title": c["title"], "paragraphs": len(c["paragraphs"])}
                                        for c in b["chapters"]]}
