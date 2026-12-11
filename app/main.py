"""Кітап Сапары — API-сервер (FastAPI). Запуск: .\\run.ps1 → http://localhost:8000"""
from __future__ import annotations

import datetime as dt
import json
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, field_validator

from app import auth, battle, books, checker, db, extras, family, game, seed, translations
from app.ai import ai

STATIC = Path(__file__).resolve().parent / "static"
app = FastAPI(title="Кітап Сапары")
db.init()
seed.load_packs()      # банк вопросов, подготовленный заранее и проверенный валидатором
seed.demo_classes()    # демо-классы для лиги (только если база пустая)
seed.demo_family()     # демо-семья: ученица, мама и папа читают «Капитанскую дочку» вместе
app.include_router(battle.router)
app.include_router(extras.router)
app.include_router(family.router)
app.include_router(auth.router)
app.add_middleware(auth.Guard)  # чужой аккаунт с паролем без входа не открыть


def user_or_404(uid: int) -> dict:
    u = db.one("SELECT * FROM users WHERE id=?", uid)
    if not u:
        raise HTTPException(404, "Пользователь не найден")
    return u


def book_or_404(book_id: str) -> dict:
    try:
        return books.get(book_id)
    except KeyError:
        raise HTTPException(404, "Книга не найдена")


# ---------------- пользователи и классы ----------------
class NewUser(BaseModel):
    nick: str = Field(min_length=2, max_length=24)
    group_id: int | None = None
    new_group: str | None = Field(default=None, max_length=40)
    school: str = ""
    role: str = Field(default="student", pattern="^(student|teacher)$")
    password: str
    lang: str = Field(default="ru", pattern="^(ru|kk)$")
    interests: list[str] = []

    @field_validator("password")
    @classmethod
    def _password_rule(cls, v: str) -> str:
        return auth.check_password(v)


@app.get("/api/health")
def health():
    return {"ok": True, "ai": ai.status()}


@app.get("/api/groups")
def groups():
    return db.all_("SELECT id, name, school, kind FROM groups ORDER BY name")


@app.post("/api/users")
def create_user(body: NewUser):
    if auth.nick_taken(body.nick):
        raise HTTPException(409, "Этот ник уже занят — добавьте цифры или букву класса")
    gid = body.group_id
    if body.new_group:
        gid = db.run("INSERT INTO groups(name, school) VALUES (?,?)", body.new_group.strip(), body.school)
    if gid and not db.one("SELECT 1 FROM groups WHERE id=?", gid):
        raise HTTPException(400, "Класс не найден")
    uid = db.run("INSERT INTO users(nick, group_id, role, lang, interests, pin_hash) VALUES (?,?,?,?,?,?)",
                 body.nick.strip(), gid, body.role, body.lang, db.dumps(body.interests), auth.hash_pin(body.password))
    return me(uid) | {"token": auth.new_session(uid)}


@app.get("/api/me/{uid}")
def me(uid: int):
    u = user_or_404(uid)
    u["demo"] = not u.pop("pin_hash")  # «отпечаток» пароля никогда не уходит в браузер; без пароля — открытый демо-аккаунт
    u["interests"] = json.loads(u["interests"] or "[]")
    u["group"] = db.one("SELECT * FROM groups WHERE id=?", u["group_id"]) if u["group_id"] else None
    have = {a["code"]: a["at"] for a in db.all_("SELECT code, at FROM achievements WHERE user_id=?", uid)}
    return {
        "user": u, "tulpar": game.tulpar_of(uid),
        "achievements": [{"code": c, "name": n, "desc": d, "got": c in have}
                         for c, (n, d) in game.ACHIEVEMENTS.items()],
        "week": game.personal_week(uid),
        "shelf": db.all_("""SELECT book_id, COUNT(CASE WHEN status='passed' THEN 1 END) passed,
                            MAX(chapter_n) at_chapter, MAX(mode) mode FROM progress WHERE user_id=?
                            GROUP BY book_id""", uid),
    }


# ---------------- книги и чтение ----------------
@app.get("/api/audio/{book_id}/{n}")
def audio_files(book_id: str, n: int):
    """Какие записи диктора есть для главы: {"ru": [1, 2], "kk": []} — номера голосов.
    Файлы лежат в app/static/audio/<язык>/voice<номер>/<книга>/<глава>.mp3; добавили файл — он сразу виден."""
    base = Path(__file__).parent / "static" / "audio"
    return {lang: [v for v in (1, 2) if (base / lang / f"voice{v}" / book_id / f"{n}.mp3").is_file()] for lang in ("ru", "kk")}


@app.get("/api/books")
def list_books(uid: int | None = None, lang: str = "ru"):
    out = [translations.book_item(b, lang) for b in books.hosted()]
    for b in out:
        prog = {p["chapter_n"]: p for p in db.all_(
            "SELECT chapter_n, status, trust FROM progress WHERE user_id=? AND book_id=?", uid, b["id"])} if uid else {}
        for c in b["chapters"]:
            p = prog.get(c["n"])
            c["status"] = p["status"] if p else "locked"
            c["trust"] = p["trust"] if p else None
            c["has_pack"] = checker.get_pack(b["id"], c["n"]) is not None
    return out


class StartBook(BaseModel):
    uid: int
    mode: str = Field(default="app", pattern="^(app|paper)$")


@app.post("/api/books/{book_id}/start")
def start_book(book_id: str, body: StartBook):
    book_or_404(book_id)
    user_or_404(body.uid)
    db.run("INSERT OR IGNORE INTO progress(user_id, book_id, chapter_n, mode) VALUES (?,?,1,?)",
           body.uid, book_id, body.mode)
    db.run("UPDATE progress SET mode=? WHERE user_id=? AND book_id=? AND status!='passed'",
           body.mode, body.uid, book_id)
    return {"ok": True}


def progress_row(uid: int, book_id: str, n: int) -> dict:
    p = db.one("SELECT * FROM progress WHERE user_id=? AND book_id=? AND chapter_n=?", uid, book_id, n)
    if not p:
        raise HTTPException(403, "Эпизод ещё закрыт — пройди проверку предыдущей главы")
    return p


@app.get("/api/books/{book_id}/chapters/{n}")
def read_chapter(book_id: str, n: int, uid: int, lang: str = "ru"):
    book = book_or_404(book_id)
    p = progress_row(uid, book_id, n)
    ch = translations.chapter(book_id, books.chapter(book_id, n), lang)  # текст на языке интерфейса или оригинал
    pack = checker.get_pack(book_id, n)
    u = user_or_404(uid)
    # «Заметки на полях»: реакции одноклассников на абзацы
    reacts = db.all_("""SELECT r.para, r.emoji, COUNT(*) c FROM reactions r JOIN users u ON u.id=r.user_id
                        WHERE r.book_id=? AND r.chapter_n=? AND (u.group_id IS ? OR u.group_id=?)
                        GROUP BY r.para, r.emoji""", book_id, n, u["group_id"], u["group_id"])
    mine = {r["para"]: r["emoji"] for r in db.all_(
        "SELECT para, emoji FROM reactions WHERE user_id=? AND book_id=? AND chapter_n=?", uid, book_id, n)}
    tb = translations.book_item({"id": book["id"], "title": book["title"], "author": book["author"], "chapters": []}, lang)
    return {"book": {"id": book["id"], "title": tb["title"], "author": tb["author"],
                     "total": len(book["chapters"])},
            "chapter": ch, "words": books.words(book_id, n), "progress": p,
            "teaser": pack["teaser"] if pack else None, "reactions": reacts, "mine": mine}


class Prediction(BaseModel):
    uid: int
    text: str = Field(max_length=500)


@app.post("/api/books/{book_id}/chapters/{n}/prediction")
def save_prediction(book_id: str, n: int, body: Prediction):
    progress_row(body.uid, book_id, n)
    db.run("UPDATE progress SET prediction=? WHERE user_id=? AND book_id=? AND chapter_n=?",
           body.text.strip(), body.uid, book_id, n)
    return {"ok": True}


class React(BaseModel):
    uid: int
    para: int
    emoji: str = Field(pattern="^(😱|🔥|🤔|😂|❤️|😢|)$")


@app.post("/api/books/{book_id}/chapters/{n}/react")
def react(book_id: str, n: int, body: React):
    progress_row(body.uid, book_id, n)
    if body.emoji:
        db.run("INSERT OR REPLACE INTO reactions VALUES (?,?,?,?,?)", body.uid, book_id, n, body.para, body.emoji)
    else:
        db.run("DELETE FROM reactions WHERE user_id=? AND book_id=? AND chapter_n=? AND para=?",
               body.uid, book_id, n, body.para)
    return {"ok": True}


# ---------------- проверка чтения ----------------
class CheckStart(BaseModel):
    uid: int
    read_seconds: int = Field(ge=0, le=36000)


@app.post("/api/books/{book_id}/chapters/{n}/check")
def check_start(book_id: str, n: int, body: CheckStart):
    p = progress_row(body.uid, book_id, n)
    db.run("UPDATE progress SET read_seconds=MAX(read_seconds, ?) WHERE user_id=? AND book_id=? AND chapter_n=?",
           body.read_seconds, body.uid, book_id, n)
    try:
        return checker.start_check(body.uid, book_id, n) | {"mode": p["mode"]}
    except LookupError as e:
        raise HTTPException(409, str(e))


class CheckSubmit(BaseModel):
    details: list[int]
    fake: int
    open_answer: str = Field(default="", max_length=3000)
    voice: bool = False
    emotion: str = Field(default="", max_length=20)
    lang: str = Field(default="ru", pattern="^(ru|kk)$")


@app.post("/api/check/{check_id}")
def check_submit(check_id: str, body: CheckSubmit):
    try:
        check = checker.submit_check(check_id, body.details, body.fake, body.open_answer)
    except LookupError as e:
        raise HTTPException(409, str(e))
    c = check.pop("ctx")
    p = progress_row(c["user_id"], c["book_id"], c["n"])
    result = game.trust_index(check, p["read_seconds"], p["mode"], books.words(c["book_id"], c["n"]))
    result["check"] = check
    db.run("INSERT INTO attempts(user_id, book_id, chapter_n, trust, passed, details) VALUES (?,?,?,?,?,?)",
           c["user_id"], c["book_id"], c["n"], result["trust"], int(result["passed"]),
           db.dumps({"fake_ok": check["fake_ok"], "open": check["open"], "flag": result["flag"],
                     "voice": body.voice}))
    if body.emotion:
        db.run("UPDATE progress SET emotion=? WHERE user_id=? AND book_id=? AND chapter_n=?",
               body.emotion, c["user_id"], c["book_id"], c["n"])
    out = {"result": result}
    if result["passed"] and p["status"] != "passed":
        pack = checker.get_pack(c["book_id"], c["n"])
        pred = checker.score_prediction(p["prediction"] or "", pack)
        out["reward"] = game.reward(c["user_id"], c["book_id"], c["n"], result, p["mode"], body.voice, pred)
        out["prediction_score"] = pred
        out["family"] = family.on_pass(c["user_id"], c["book_id"], c["n"], body.lang)
        nxt = c["n"] + 1
        nxt_pack = checker.get_pack(c["book_id"], nxt)
        out["next"] = {"n": nxt, "teaser": nxt_pack["teaser"] if nxt_pack else None} \
            if nxt <= len(books.get(c["book_id"])["chapters"]) else None
    return out


# ---------------- лига ----------------
@app.get("/api/league")
def league():
    return game.league()


@app.get("/")
def index():
    return FileResponse(STATIC / "index.html")


# PWA: сервис-воркер должен лежать в корне сайта, чтобы управлять всеми страницами
@app.get("/sw.js")
def service_worker():
    return FileResponse(STATIC / "sw.js", media_type="text/javascript", headers={"Cache-Control": "no-cache"})


@app.get("/manifest.webmanifest")
def manifest():
    return FileResponse(STATIC / "manifest.webmanifest", media_type="application/manifest+json")


app.mount("/static", StaticFiles(directory=STATIC), name="static")
