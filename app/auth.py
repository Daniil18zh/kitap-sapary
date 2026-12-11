"""Вход по нику и паролю + защита чужих аккаунтов.

  • При регистрации ученик (учитель, родитель) придумывает пароль: от 8 символов, латинские буквы и цифры
    (правило — check_password). В базе хранится не пароль, а его «отпечаток» (PBKDF2-SHA256 с солью) —
    даже владелец базы не узнает пароль. Колонка в базе по-прежнему называется pin_hash.
  • После входа браузер получает случайный токен сессии и отправляет его в заголовке X-Token.
  • Сторож (middleware) смотрит, к чьему аккаунту обращается запрос (uid в адресе, в параметрах
    или в теле). Если у аккаунта есть пароль, нужен токен именно этого пользователя — иначе 401.
  • 5 неверных паролей подряд → вход по этому нику закрыт на 5 минут (перебор не пройдёт).
  • Демо-аккаунты (Айгерим, её мама, учитель) — без пароля и открыты специально: для жюри и гостей.
"""
from __future__ import annotations

import hashlib
import json
import re
import secrets
import time

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field

from app import db

router = APIRouter(prefix="/api")
UID_IN_PATH = re.compile(r"^/api/(?:me|recommend|quote|prizes|family)/(\d+)(?:/|$)")
UID_IN_QUERY = re.compile(r"(?:^|&)uid=(\d+)")
FAILS: dict[str, list[float]] = {}  # ник → время неудачных попыток
LOCK_AFTER, LOCK_SECONDS = 5, 300


PASSWORD_RULE = "Пароль: от 8 символов, латинские буквы и хотя бы одна цифра, без пробелов"


def check_password(p: str) -> str:
    """Правило пароля (такое же проверяет и интерфейс): 8–64 символа, только латиница, цифры и знаки
    без пробелов, обязательно хотя бы одна латинская буква и одна цифра."""
    if not (8 <= len(p) <= 64 and re.fullmatch(r"[\x21-\x7e]+", p)
            and re.search(r"[A-Za-z]", p) and re.search(r"\d", p)):
        raise ValueError(PASSWORD_RULE)
    return p


def hash_pin(pin: str, salt: str | None = None) -> str:
    salt = salt or secrets.token_hex(8)
    digest = hashlib.pbkdf2_hmac("sha256", pin.encode(), salt.encode(), 100_000).hex()
    return f"{salt}${digest}"


def pin_ok(pin: str, stored: str) -> bool:
    salt, _ = stored.split("$", 1)
    return secrets.compare_digest(hash_pin(pin, salt), stored)


def new_session(uid: int) -> str:
    token = secrets.token_urlsafe(24)
    db.run("INSERT INTO sessions(token, user_id) VALUES (?,?)", token, uid)
    return token


def nick_taken(nick: str) -> bool:
    return db.one("SELECT 1 FROM users WHERE lower(nick)=lower(?)", nick.strip()) is not None


# ---------------- вход и выход ----------------
class Login(BaseModel):
    nick: str = Field(min_length=2, max_length=24)
    password: str = Field(min_length=1, max_length=64)


@router.post("/login")
def login(body: Login):
    key = body.nick.strip().lower()
    recent = [t for t in FAILS.get(key, []) if time.time() - t < LOCK_SECONDS]
    if len(recent) >= LOCK_AFTER:
        raise HTTPException(429, "Слишком много попыток — подождите 5 минут")
    for u in db.all_("SELECT id, pin_hash FROM users WHERE lower(nick)=? AND pin_hash IS NOT NULL", key):
        if pin_ok(body.password, u["pin_hash"]):
            FAILS.pop(key, None)
            return {"uid": u["id"], "token": new_session(u["id"])}
    FAILS[key] = recent + [time.time()]
    raise HTTPException(401, "Неверный ник или пароль")


class Logout(BaseModel):
    token: str = ""


@router.post("/logout")
def logout(body: Logout):
    db.run("DELETE FROM sessions WHERE token=?", body.token)
    return {"ok": True}


DEMO = {"student": "Айгерим", "parent": "Мама Сауле", "teacher": "Учитель Гульнара"}


@router.post("/demo-reset")
def demo_reset():
    """Кнопка «Сбросить демо»: демо-семья снова как в начале защиты (чужие аккаунты не трогаем)."""
    from app import seed
    seed.reset_demo_family()
    return {"ok": True}


@router.post("/demo/{role}")
def demo(role: str):
    """Демо-вход в один клик: готовый ученик с прогрессом и семьёй, мама из этой семьи или учитель 8 «А»."""
    if role not in DEMO:
        raise HTTPException(404, "Нет такого демо-входа")
    u = db.one("SELECT id FROM users WHERE nick=? AND pin_hash IS NULL ORDER BY id LIMIT 1", DEMO[role])
    if not u:
        raise HTTPException(404, "Демо-аккаунт не найден")
    return {"uid": u["id"], "token": ""}


# ---------------- сторож ----------------
def _target_uid(path: str, query: str, body: bytes) -> int | None:
    m = UID_IN_PATH.match(path) or UID_IN_QUERY.search(query)
    if m:
        return int(m.group(1))
    if body:
        try:
            data = json.loads(body)
            if isinstance(data, dict) and isinstance(data.get("uid"), int):
                return data["uid"]
        except ValueError:
            return None
    return None


def allowed(uid: int, token: str) -> bool:
    u = db.one("SELECT pin_hash FROM users WHERE id=?", uid)
    if not u or not u["pin_hash"]:  # нет такого пользователя (ответит 404) или открытый демо-аккаунт
        return True
    return bool(token) and db.one("SELECT 1 FROM sessions WHERE token=? AND user_id=?", token, uid) is not None


class Guard:
    """ASGI-сторож: читает тело запроса, проверяет право на аккаунт и отдаёт тело дальше без изменений."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or not scope["path"].startswith("/api/"):
            return await self.app(scope, receive, send)
        body, more = b"", True
        while more:
            msg = await receive()
            body += msg.get("body", b"")
            more = msg.get("more_body", False)
        headers = dict(scope["headers"])
        token = headers.get(b"x-token", b"").decode()
        uid = _target_uid(scope["path"], scope.get("query_string", b"").decode(), body)
        if uid is not None and not allowed(uid, token):
            payload = json.dumps({"detail": "Нужно войти в аккаунт"}, ensure_ascii=False).encode()
            await send({"type": "http.response.start", "status": 401,
                        "headers": [(b"content-type", b"application/json; charset=utf-8")]})
            return await send({"type": "http.response.body", "body": payload})
        sent = False

        async def replay():
            nonlocal sent
            if not sent:
                sent = True
                return {"type": "http.request", "body": body, "more_body": False}
            return await receive()

        return await self.app(scope, replay, send)
