"""Проверка чтения.

Банк вопросов к главе («пак») хранится в БД. Его генерирует ИИ по ТЕКСТУ главы,
а наш код ПРОВЕРЯЕТ ответ ИИ (цитаты должны реально быть в тексте) — так ловим ошибки ИИ.
Учитель видит пак и может его одобрить.

Проверка ученика состоит из 3 частей:
  • вопросы по деталям — 3 случайных из банка (у соседа по парте будут другие);
  • «Найди подделку» — 2 настоящие цитаты + 1 сочинённая ИИ;
  • открытый вопрос «почему?» — ответ текстом или голосом, оценка по ключевым фактам.
"""
from __future__ import annotations

import json
import random
import re
import secrets
import time

from app import books, db
from app.ai import AIUnavailable, ai

PACK_SCHEMA = {
    "type": "object",
    "properties": {
        "details": {"type": "array", "description": "5 вопросов о мелких деталях главы", "items": {
            "type": "object",
            "properties": {
                "q": {"type": "string"},
                "options": {"type": "array", "items": {"type": "string"}, "description": "4 варианта"},
                "answer": {"type": "integer", "description": "индекс верного варианта 0..3"},
                "para": {"type": "integer", "description": "номер абзаца (с 0), где ответ"},
            },
            "required": ["q", "options", "answer", "para"], "additionalProperties": False}},
        "fake": {"type": "object", "properties": {
            "quotes": {"type": "array", "items": {"type": "string"},
                       "description": "3 цитаты: 2 дословно из текста, 1 сочинённая в стиле автора"},
            "fake": {"type": "integer", "description": "индекс сочинённой цитаты"}},
            "required": ["quotes", "fake"], "additionalProperties": False},
        "open": {"type": "object", "properties": {
            "q": {"type": "string", "description": "вопрос «почему/как», ответ требует понимания главы"},
            "key_points": {"type": "array", "items": {"type": "object", "properties": {
                "point": {"type": "string"},
                "keywords": {"type": "array", "items": {"type": "string"}}},
                "required": ["point", "keywords"], "additionalProperties": False}},
            "para": {"type": "array", "items": {"type": "integer"}}},
            "required": ["q", "key_points", "para"], "additionalProperties": False},
        "teaser": {"type": "string", "description": "интрига к ЭТОЙ главе без спойлеров, 1–2 предложения"},
        "events": {"type": "array", "items": {"type": "string"}, "description": "ключевые слова главных событий"},
    },
    "required": ["details", "fake", "open", "teaser", "events"],
    "additionalProperties": False,
}

SYSTEM = ("Ты методист по литературе для школ Казахстана. Составляешь проверку того, что ученик "
          "действительно прочитал главу, а не краткий пересказ из интернета. Спрашивай о конкретных "
          "деталях текста, которых нет в пересказах. Пиши на языке книги.")


# ---------------- генерация и проверка банка вопросов ----------------
def norm(s: str) -> str:
    return re.sub(r"[^\w]+", " ", s.lower().replace("ё", "е")).strip()


def validate_pack(pack: dict, book_id: str, n: int) -> list[str]:
    """Наша проверка ответа ИИ. Возвращает список проблем (пустой — всё хорошо)."""
    text = norm(books.chapter_text(book_id, n))
    n_par = len(books.chapter(book_id, n)["paragraphs"])
    problems = []
    for i, d in enumerate(pack["details"]):
        if len(d["options"]) != 4 or not 0 <= d["answer"] < 4:
            problems.append(f"вопрос {i + 1}: нужно 4 варианта и верный индекс")
        if not 0 <= d["para"] < n_par:
            problems.append(f"вопрос {i + 1}: нет абзаца {d['para']}")
    q, f = pack["fake"]["quotes"], pack["fake"]["fake"]
    if len(q) != 3 or not 0 <= f < 3:
        problems.append("подделка: нужно 3 цитаты")
    else:
        for i, quote in enumerate(q):
            inside = norm(quote) in text
            if i == f and inside:
                problems.append("подделка: «сочинённая» цитата на самом деле есть в тексте")
            if i != f and not inside:
                problems.append(f"подделка: цитаты «{quote[:40]}…» нет в тексте")
    return problems


def generate_pack(book_id: str, n: int) -> dict:
    ch = books.chapter(book_id, n)
    numbered = "\n".join(f"[{i}] {p}" for i, p in enumerate(ch["paragraphs"]))
    prompt = (f"Книга: «{books.get(book_id)['title']}». {ch['title']}.\n"
              "Абзацы пронумерованы. Настоящие цитаты в «Найди подделку» — ДОСЛОВНО из текста, "
              "одно предложение каждая. Сочинённая — похожая по стилю, но такого в тексте нет.\n\n"
              + numbered)
    pack, provider = ai.json(prompt, PACK_SCHEMA, SYSTEM)
    problems = validate_pack(pack, book_id, n)
    db.run("INSERT OR REPLACE INTO packs(book_id, chapter_n, data, approved, source) VALUES (?,?,?,0,?)",
           book_id, n, db.dumps(pack), provider)
    return {"pack": pack, "provider": provider, "problems": problems}


def get_pack(book_id: str, n: int) -> dict | None:
    row = db.one("SELECT data FROM packs WHERE book_id=? AND chapter_n=?", book_id, n)
    return json.loads(row["data"]) if row else None


# ---------------- проверка ученика ----------------
CHECKS: dict[str, dict] = {}  # check_id -> какие вопросы выданы (в памяти сервера)


def start_check(user_id: int, book_id: str, n: int) -> dict:
    # ученику выдаём только пак, который одобрил учитель (готовые паки проходят валидатор при загрузке)
    row = db.one("SELECT data FROM packs WHERE book_id=? AND chapter_n=? AND approved=1", book_id, n)
    pack = json.loads(row["data"]) if row else None
    if not pack:
        raise LookupError("Для этой главы ещё нет вопросов — попросите учителя их подготовить")
    picks = random.sample(range(len(pack["details"])), k=min(3, len(pack["details"])))
    order = list(range(3))
    random.shuffle(order)  # перемешиваем цитаты, чтобы подделка была в разных местах
    check_id = secrets.token_hex(8)
    CHECKS[check_id] = {"user_id": user_id, "book_id": book_id, "n": n, "picks": picks,
                        "order": order, "started": time.time()}
    return {
        "check_id": check_id,
        "details": [{"q": pack["details"][i]["q"], "options": pack["details"][i]["options"]} for i in picks],
        "quotes": [pack["fake"]["quotes"][i] for i in order],
        "open_q": pack["open"]["q"],
    }


def grade_open_offline(answer: str, key_points: list[dict]) -> dict:
    """Собственный алгоритм без ИИ: ищем в ответе ключевые факты по основам слов (первые 5 букв)."""
    stems = {w[:5] for w in norm(answer).split() if len(w) > 2}
    matched = [kp["point"] for kp in key_points
               if any(norm(k)[:5] in stems or norm(k) in norm(answer) for k in kp["keywords"])]
    score = len(matched) / max(1, len(key_points))
    return {"score": round(score, 2), "matched": matched, "method": "offline",
            "feedback": "Хорошо раскрыто!" if score >= .67 else "Не хватает деталей из главы."}


OPEN_SCHEMA = {"type": "object", "properties": {
    "score": {"type": "number", "description": "0..1 — насколько ответ раскрывает ключевые факты"},
    "matched": {"type": "array", "items": {"type": "string"}, "description": "какие ключевые факты названы"},
    "feedback": {"type": "string", "description": "1–2 предложения ученику, без готового ответа"},
    "generic": {"type": "boolean", "description": "ответ общий, как краткий пересказ, без деталей текста"}},
    "required": ["score", "matched", "feedback", "generic"], "additionalProperties": False}


def grade_open(answer: str, book_id: str, n: int, pack: dict) -> dict:
    if len(answer.split()) < 4:
        return {"score": 0, "matched": [], "method": "rule", "feedback": "Ответ слишком короткий."}
    # в режиме auto для оценки используем только Claude (быстро); Ollama — если выбрана явно
    if "claude" in ai.providers() or ai.setting == "ollama":
        paras = books.chapter(book_id, n)["paragraphs"]
        ctx = "\n".join(paras[i] for i in pack["open"]["para"] if 0 <= i < len(paras))
        kp = "\n".join(f"- {k['point']}" for k in pack["open"]["key_points"])
        prompt = (f"Вопрос ученику: {pack['open']['q']}\nКлючевые факты:\n{kp}\n"
                  f"Фрагмент главы:\n{ctx}\n\nОтвет ученика:\n{answer}\n\n"
                  "Оцени, раскрывает ли ответ ключевые факты своими словами. Не подсказывай ответ.")
        try:
            res, provider = ai.json(prompt, OPEN_SCHEMA, SYSTEM, max_tokens=1500)
            res["score"] = max(0.0, min(1.0, float(res["score"])))
            if res.get("generic"):
                res["score"] = min(res["score"], 0.4)
            res["method"] = provider
            return res
        except AIUnavailable:
            pass
    return grade_open_offline(answer, pack["open"]["key_points"])


def submit_check(check_id: str, details: list[int], fake: int, open_answer: str) -> dict:
    c = CHECKS.pop(check_id, None)
    if not c:
        raise LookupError("Проверка устарела — начните заново")
    pack = get_pack(c["book_id"], c["n"])
    paras = books.chapter(c["book_id"], c["n"])["paragraphs"]
    det_res = []
    for i, given in zip(c["picks"], details + [-1] * 3):
        d = pack["details"][i]
        ok = given == d["answer"]
        # «Хранитель книги»: не говорим правильный ответ, а отправляем к абзацу
        hint = None if ok else {"para": d["para"], "start": paras[d["para"]][:90] + "…"}
        det_res.append({"ok": ok, "hint": hint})
    fake_ok = 0 <= fake < 3 and c["order"][fake] == pack["fake"]["fake"]
    open_res = grade_open(open_answer, c["book_id"], c["n"], pack)
    return {"ctx": c, "details": det_res, "fake_ok": fake_ok, "open": open_res,
            "seconds_on_check": round(time.time() - c["started"])}


def score_prediction(prediction: str, pack: dict) -> float:
    """Насколько предсказание ученика совпало с событиями главы (0..1)."""
    if not prediction:
        return 0.0
    stems = {w[:5] for w in norm(prediction).split() if len(w) > 3}
    ev = [norm(e)[:5] for e in pack.get("events", [])]
    return round(sum(1 for e in ev if e in stems) / max(1, min(3, len(ev))), 2)
