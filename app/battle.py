"""«Битва классов» в стиле Kahoot: ведущий показывает вопросы на проекторе,
игроки (класс или жюри) отвечают с телефонов по QR-коду. Телефоны опрашивают сервер раз в секунду."""
from __future__ import annotations

import json
import random
import secrets
import socket
import time

import segno
from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import books, checker, db

router = APIRouter(prefix="/api/battle")
QUESTION_SECONDS = 20


def lan_ip() -> str:
    """IP ноутбука в локальной сети — его кодируем в QR, чтобы телефоны могли подключиться."""
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("10.255.255.255", 1))
        return s.getsockname()[0]
    except OSError:
        return "127.0.0.1"
    finally:
        s.close()


def build_questions(book_id: str, n: int) -> list[dict]:
    pack = checker.get_pack(book_id, n)
    if not pack:
        raise HTTPException(409, "Для этой главы ещё нет вопросов")
    qs = [{"q": d["q"], "options": d["options"], "answer": d["answer"]} for d in pack["details"]]
    random.shuffle(qs)
    f = pack["fake"]
    qs.insert(2, {"q": "Найди подделку! Какой цитаты НЕТ в главе?", "options": f["quotes"], "answer": f["fake"]})
    return qs[:5]


class NewBattle(BaseModel):
    book_id: str
    n: int
    port: int = 8000


@router.post("")
def create(body: NewBattle):
    code = f"{secrets.randbelow(9000) + 1000}"
    db.run("INSERT INTO battles(code, book_id, chapter_n, questions) VALUES (?,?,?,?)",
           code, body.book_id, body.n, db.dumps(build_questions(body.book_id, body.n)))
    url = f"http://{lan_ip()}:{body.port}/#/join/{code}"
    qr = segno.make(url, error="m").svg_inline(scale=6, dark="#22204f")
    return {"code": code, "url": url, "qr": qr}


def get_battle(code: str) -> dict:
    b = db.one("SELECT * FROM battles WHERE code=?", code)
    if not b:
        raise HTTPException(404, "Битва не найдена")
    b["questions"] = json.loads(b["questions"])
    return b


def tick(b: dict) -> dict:
    """Если время вопроса вышло — показываем правильный ответ."""
    if b["state"] == "question" and time.time() - b["q_started"] > QUESTION_SECONDS:
        db.run("UPDATE battles SET state='reveal' WHERE code=?", b["code"])
        b["state"] = "reveal"
    return b


@router.get("/{code}")
def state(code: str, nick: str | None = None):
    b = tick(get_battle(code))
    players = db.all_("SELECT nick, score, answers FROM battle_players WHERE code=? ORDER BY score DESC", code)
    out = {"code": code, "state": b["state"], "q_index": b["q_index"], "total": len(b["questions"]),
           "players": [{"nick": p["nick"], "score": p["score"]} for p in players],
           "book": books.get(b["book_id"])["title"], "chapter": b["chapter_n"]}
    if b["state"] in ("question", "reveal"):
        q = b["questions"][b["q_index"]]
        out["question"] = {"q": q["q"], "options": q["options"],
                           "left": max(0, round(QUESTION_SECONDS - (time.time() - b["q_started"])))}
        answered = sum(1 for p in players if str(b["q_index"]) in json.loads(p["answers"]))
        out["answered"] = answered
        if b["state"] == "reveal":
            out["question"]["answer"] = q["answer"]
    if nick:
        me = next((p for p in players if p["nick"] == nick), None)
        if me:
            out["my_answer"] = json.loads(me["answers"]).get(str(b["q_index"]))
    return out


class Join(BaseModel):
    nick: str = Field(min_length=1, max_length=20)


@router.post("/{code}/join")
def join(code: str, body: Join):
    get_battle(code)
    db.run("INSERT OR IGNORE INTO battle_players(code, nick) VALUES (?,?)", code, body.nick.strip())
    return {"ok": True}


@router.post("/{code}/next")
def next_question(code: str):
    b = get_battle(code)
    if b["q_index"] + 1 >= len(b["questions"]):
        db.run("UPDATE battles SET state='final' WHERE code=?", code)
    else:
        db.run("UPDATE battles SET state='question', q_index=q_index+1, q_started=? WHERE code=?",
               time.time(), code)
    return state(code)


class Answer(BaseModel):
    nick: str
    choice: int


@router.post("/{code}/answer")
def answer(code: str, body: Answer):
    b = tick(get_battle(code))
    if b["state"] != "question":
        raise HTTPException(409, "Время вышло")
    p = db.one("SELECT * FROM battle_players WHERE code=? AND nick=?", code, body.nick)
    if not p:
        raise HTTPException(404, "Сначала войдите в битву")
    answers = json.loads(p["answers"])
    if str(b["q_index"]) in answers:
        return {"ok": True}
    q = b["questions"][b["q_index"]]
    ok = body.choice == q["answer"]
    # за верный ответ 500 + до 500 за скорость
    pts = 500 + round(500 * max(0, 1 - (time.time() - b["q_started"]) / QUESTION_SECONDS)) if ok else 0
    answers[str(b["q_index"])] = body.choice
    db.run("UPDATE battle_players SET score=score+?, answers=? WHERE code=? AND nick=?",
           pts, db.dumps(answers), code, body.nick)
    return {"ok": True}
