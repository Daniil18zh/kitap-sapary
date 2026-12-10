"""«Семья» — читаем вместе с родными.

Как это работает:
  1. Ученик создаёт семью и получает код вида ABC-123.
  2. Мама, папа, бабушка, брат… вводят код на своём телефоне (без класса и школы) и попадают в семью.
  3. У семьи одна «книга семьи»: все читают её в той же читалке и проходят те же проверки.
  4. Видно, кто на какой главе; есть общая цель недели, вопрос для разговора за ужином
     и записки к главам («Мне тоже понравилась эта глава!»).
  5. Если двое из семьи прошли одну и ту же главу — значок «Читаем вместе» и бонусный жетон.

Родитель видит только свою семью: прогресс, но не ответы в проверках и не чужих детей.
"""
from __future__ import annotations

import datetime as dt
import json
import random
from pathlib import Path

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import auth, books, db, game, translations

router = APIRouter(prefix="/api/family")
TALK = json.loads((Path(__file__).resolve().parent.parent / "data" / "family_talk.json").read_text("utf-8"))
CODE_ABC = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"  # без похожих O/0, I/1
RELATIONS = ("mom", "dad", "grandma", "grandpa", "sister", "brother", "child", "other")


def new_code() -> str:
    while True:
        c = "".join(random.choices(CODE_ABC, k=3)) + "-" + "".join(random.choices(CODE_ABC, k=3))
        if not db.one("SELECT 1 FROM families WHERE code=?", c):
            return c


def norm_code(code: str) -> str:
    c = "".join(ch for ch in code.upper() if ch.isalnum())
    return f"{c[:3]}-{c[3:6]}"


def user(uid: int) -> dict:
    u = db.one("SELECT * FROM users WHERE id=?", uid)
    if not u:
        raise HTTPException(404, "Пользователь не найден")
    return u


def family_of(uid: int) -> dict | None:
    u = user(uid)
    return db.one("SELECT * FROM families WHERE id=?", u["family_id"]) if u["family_id"] else None


def talk_question(book_id: str, n: int, lang: str) -> str | None:
    """Вопрос для разговора за ужином: из нашего банка, а если его нет — открытый вопрос проверки."""
    q = TALK.get(book_id, {}).get(str(n))
    if q:
        return q.get(lang) or q["ru"]
    pack = db.one("SELECT data FROM packs WHERE book_id=? AND chapter_n=?", book_id, n)
    return json.loads(pack["data"])["open"]["q"] if pack else None


# ---------------- просмотр семьи ----------------
@router.get("/peek/{code}")
def peek(code: str):
    """Что увидит родственник перед входом: название семьи и кто в ней уже есть."""
    f = db.one("SELECT * FROM families WHERE code=?", norm_code(code))
    if not f:
        raise HTTPException(404, "Семья не найдена")
    members = db.all_("SELECT nick, relation FROM users WHERE family_id=? ORDER BY id", f["id"])
    return {"code": f["code"], "name": f["name"], "members": members}


@router.get("/{uid}")
def family_info(uid: int, lang: str = "ru", today: dt.date | None = None):
    f = family_of(uid)
    if not f:
        return {"family": None}
    today = today or dt.date.today()
    a, b = game.week_bounds(today)
    book = books.get(f["book_id"])
    total = len(book["chapters"])
    members = []
    for m in db.all_("SELECT id, nick, role, relation, streak FROM users WHERE family_id=? ORDER BY id", f["id"]):
        rows = db.all_("SELECT chapter_n, status, passed_at FROM progress WHERE user_id=? AND book_id=?",
                       m["id"], f["book_id"])
        passed = sorted(r["chapter_n"] for r in rows if r["status"] == "passed")
        m |= {"passed": len(passed), "passed_list": passed,
              "at": min([r["chapter_n"] for r in rows if r["status"] != "passed"] or [len(passed) + 1 if passed else 1]),
              "week": sum(1 for r in rows if r["status"] == "passed" and a <= (r["passed_at"] or "") < b),
              "me": m["id"] == uid}
        m["at"] = min(m["at"], total)
        members.append(m)
    by_ch: dict[int, int] = {}
    for m in members:
        for n in m["passed_list"]:
            by_ch[n] = by_ch.get(n, 0) + 1
    together = sorted(n for n, k in by_ch.items() if k >= 2)
    goal = f["weekly_goal"] or max(3, len(members) * 3)
    week_done = sum(m["week"] for m in members)
    # о чём поговорить: самая дальняя глава, которую кто-то в семье уже прочитал
    talk_n = max(by_ch) if by_ch else 1
    chapters = translations.book_item({"id": book["id"], "title": book["title"],
                                       "chapters": [{"n": c["n"], "title": c["title"]} for c in book["chapters"]]}, lang)
    notes = db.all_("""SELECT n.id, n.chapter_n, n.text, n.emoji, n.created, u.nick, u.relation, u.id uid
                       FROM family_notes n JOIN users u ON u.id=n.user_id
                       WHERE n.family_id=? AND n.book_id=? ORDER BY n.id DESC LIMIT 30""", f["id"], f["book_id"])
    return {
        "family": {"id": f["id"], "code": f["code"], "name": f["name"], "book_id": f["book_id"]},
        "book": {"id": book["id"], "title": chapters["title"], "total": total,
                 "chapters": [{"n": c["n"], "title": c["title"]} for c in chapters["chapters"]]},
        "members": members,
        "week": {"goal": goal, "done": week_done, "pct": min(100, round(100 * week_done / goal))},
        "together": together,
        "talk": {"n": talk_n, "q": talk_question(f["book_id"], talk_n, lang)},
        "notes": notes,
    }


# ---------------- создать / войти / выйти ----------------
class Create(BaseModel):
    name: str = Field(default="", max_length=40)


@router.post("/{uid}/create")
def create(uid: int, body: Create):
    u = user(uid)
    if u["family_id"]:
        raise HTTPException(409, "Вы уже в семье")
    fid = db.run("INSERT INTO families(code, name, book_id) VALUES (?,?,?)",
                 new_code(), body.name.strip() or f"Семья {u['nick']}", "kapitanskaya-dochka")
    db.run("UPDATE users SET family_id=?, relation=COALESCE(relation, 'child') WHERE id=?", fid, uid)
    return family_info(uid)


class JoinExisting(BaseModel):
    code: str = Field(min_length=6, max_length=10)


@router.post("/{uid}/join")
def join_existing(uid: int, body: JoinExisting):
    """Уже зарегистрированный ученик (например, брат или сестра) входит в семью по коду."""
    f = db.one("SELECT * FROM families WHERE code=?", norm_code(body.code))
    if not f:
        raise HTTPException(404, "Семья не найдена")
    db.run("UPDATE users SET family_id=?, relation=COALESCE(relation, 'child') WHERE id=?", f["id"], uid)
    return family_info(uid)


class JoinNew(BaseModel):
    code: str = Field(min_length=6, max_length=10)
    nick: str = Field(min_length=2, max_length=24)
    relation: str = Field(default="mom", pattern="^(" + "|".join(RELATIONS) + ")$")
    lang: str = Field(default="ru", pattern="^(ru|kk)$")
    pin: str = Field(pattern=r"^\d{4}$")


@router.post("/join")
def join_new(body: JoinNew):
    """Родственник без аккаунта: вводит код семьи и имя — класс и школа не нужны."""
    f = db.one("SELECT * FROM families WHERE code=?", norm_code(body.code))
    if not f:
        raise HTTPException(404, "Семья не найдена")
    if auth.nick_taken(body.nick):
        raise HTTPException(409, "Это имя уже занято — добавьте, например, имя ребёнка: «Мама Айгерим»")
    uid = db.run("INSERT INTO users(nick, role, lang, family_id, relation, pin_hash) VALUES (?,?,?,?,?,?)",
                 body.nick.strip(), "parent", body.lang, f["id"], body.relation, auth.hash_pin(body.pin))
    db.run("INSERT OR IGNORE INTO progress(user_id, book_id, chapter_n) VALUES (?,?,1)", uid, f["book_id"])
    return {"uid": uid, "token": auth.new_session(uid)}


@router.post("/{uid}/leave")
def leave(uid: int):
    db.run("UPDATE users SET family_id=NULL WHERE id=?", uid)
    return {"ok": True}


class SetBook(BaseModel):
    book_id: str


@router.post("/{uid}/book")
def set_book(uid: int, body: SetBook):
    f = family_of(uid) or {}
    if not f:
        raise HTTPException(404, "Семья не найдена")
    try:
        books.get(body.book_id)
    except KeyError:
        raise HTTPException(404, "Книга не найдена")
    db.run("UPDATE families SET book_id=? WHERE id=?", body.book_id, f["id"])
    for m in db.all_("SELECT id FROM users WHERE family_id=?", f["id"]):
        db.run("INSERT OR IGNORE INTO progress(user_id, book_id, chapter_n) VALUES (?,?,1)", m["id"], body.book_id)
    return family_info(uid)


# ---------------- записки к главам ----------------
class Note(BaseModel):
    chapter_n: int = Field(ge=1, le=200)
    text: str = Field(default="", max_length=280)
    emoji: str = Field(default="", max_length=8)


@router.post("/{uid}/notes")
def add_note(uid: int, body: Note):
    f = family_of(uid)
    if not f:
        raise HTTPException(404, "Семья не найдена")
    if not body.text.strip() and not body.emoji:
        raise HTTPException(400, "Напишите записку или выберите смайлик")
    db.run("INSERT INTO family_notes(family_id, user_id, book_id, chapter_n, text, emoji) VALUES (?,?,?,?,?,?)",
           f["id"], uid, f["book_id"], body.chapter_n, body.text.strip(), body.emoji)
    return {"ok": True}


@router.get("/{uid}/notes/{book_id}/{n}")
def chapter_notes(uid: int, book_id: str, n: int, lang: str = "ru"):
    """Для читалки: записки семьи к этой главе и вопрос для разговора."""
    f = family_of(uid)
    if not f or f["book_id"] != book_id:
        return {"family": False}
    notes = db.all_("""SELECT n.text, n.emoji, u.nick, u.relation FROM family_notes n JOIN users u ON u.id=n.user_id
                       WHERE n.family_id=? AND n.book_id=? AND n.chapter_n=? ORDER BY n.id""", f["id"], book_id, n)
    return {"family": True, "notes": notes, "talk": talk_question(book_id, n, lang)}


# ---------------- бонус за совместное чтение (вызывается после пройденной проверки) ----------------
def on_pass(uid: int, book_id: str, n: int, lang: str = "ru") -> dict | None:
    f = family_of(uid)
    if not f or f["book_id"] != book_id:
        return None
    mates = db.all_("""SELECT u.id, u.nick FROM users u JOIN progress p ON p.user_id=u.id
                       WHERE u.family_id=? AND u.id<>? AND p.book_id=? AND p.chapter_n=? AND p.status='passed'""",
                    f["id"], uid, book_id, n)
    out = {"with": [m["nick"] for m in mates], "bonus": 0, "badge": False, "talk": talk_question(book_id, n, lang)}
    if mates:
        out["bonus"] = 1
        db.run("UPDATE users SET tokens=tokens+1 WHERE id=?", uid)
        out["badge"] = game.grant(uid, "together")
        for m in mates:
            game.grant(m["id"], "together")
    return out
