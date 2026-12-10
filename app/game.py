"""Игровая логика — полностью НАШ код, без ИИ: индекс доверия, баллы, жетоны,
серии дней, тұлпар, значки, лига классов, рейд класса."""
from __future__ import annotations

import datetime as dt

from app import books, db

PASS_TRUST = 65  # с какого индекса доверия глава засчитывается

# Тұлпар растёт по казахской «возрастной лестнице» коня
TULPAR_LEVELS = [
    (0, "Құлын", "жеребёнок"), (2, "Жабағы", "годовалый"), (4, "Тай", "двухлетка"),
    (6, "Құнан", "трёхлетка"), (9, "Дөнен", "четырёхлетка"), (12, "Тұлпар", "крылатый конь"),
]

ACHIEVEMENTS = {
    "first": ("Первая глава", "Пройдена первая проверка"),
    "streak3": ("Огонёк", "3 дня чтения подряд"),
    "streak7": ("Пламя", "7 дней чтения подряд"),
    "sharp": ("Зоркий глаз", "Все детали верно с первого раза"),
    "fakehunter": ("Охотник на подделки", "Нашёл 3 подделки"),
    "prophet": ("Пророк", "Предсказание сбылось"),
    "voice": ("Голос книги", "Пересказ голосом"),
    "paper": ("Бумажный читатель", "Глава из бумажной книги"),
    "book": ("Книга покорена", "Прочитана вся книга"),
    "battle": ("Чемпион битвы", "Победа в битве классов"),
    "tulpar": ("Крылья тұлпара", "Тұлпар обрёл крылья"),
    "together": ("Читаем вместе", "Ты и кто-то из семьи прочитали одну главу"),
    "family": ("Читающая семья", "Обсудили главу с семьёй"),
}

# Семейные задания тоже кормят тұлпара: 2 обсуждённых вопроса = +1 шаг, но не больше 3 шагов,
# чтобы главным «кормом» оставалось чтение и проверка глав.
FAMILY_PER_STEP, FAMILY_MAX_STEPS = 2, 3


def trust_index(check: dict, read_seconds: int, mode: str, words: int) -> dict:
    """Индекс доверия 0..100 из нескольких сигналов. Формулу можно объяснить на защите:
       детали 45 + подделка 20 + открытый ответ 25 + время чтения 10."""
    det = sum(d["ok"] for d in check["details"]) / max(1, len(check["details"]))
    parts = {"details": round(45 * det), "fake": 20 if check["fake_ok"] else 0,
             "open": round(25 * check["open"]["score"])}
    flag = None
    if mode == "paper":
        parts["time"] = 5  # читал бумажную книгу — время не измерить, нейтральный балл
    else:
        wpm = words / max(read_seconds / 60, 0.1)
        if wpm <= 350:
            parts["time"] = 10
        elif wpm <= 700:
            parts["time"] = 5
        else:
            parts["time"] = 0
            flag = f"Слишком быстро: {round(wpm)} слов/мин"
    total = sum(parts.values())
    return {"trust": total, "parts": parts, "passed": total >= PASS_TRUST, "flag": flag}


def tulpar(passed: int, family_done: int = 0) -> dict:
    """passed — пройденные главы, family_done — обсуждённые семейные задания. Шаги = главы + семейный бонус."""
    bonus = min(FAMILY_MAX_STEPS, family_done // FAMILY_PER_STEP)
    steps = passed + bonus
    lvl = [l for l in TULPAR_LEVELS if steps >= l[0]][-1]
    nxt = next((l for l in TULPAR_LEVELS if l[0] > steps), None)
    return {"level": TULPAR_LEVELS.index(lvl), "name": lvl[1], "ru": lvl[2], "passed": steps,
            "chapters": passed, "family": family_done, "family_steps": bonus,
            "family_to_step": (FAMILY_PER_STEP - family_done % FAMILY_PER_STEP) if bonus < FAMILY_MAX_STEPS else None,
            "next_at": nxt[0] if nxt else None, "next_name": nxt[1] if nxt else None}


def family_done(user_id: int) -> int:
    return db.one("SELECT COUNT(*) c FROM family_quests WHERE kid_id=? AND status='done'", user_id)["c"]


def tulpar_of(user_id: int) -> dict:
    return tulpar(passed_count(user_id), family_done(user_id))


def grant(user_id: int, code: str) -> bool:
    if db.one("SELECT 1 FROM achievements WHERE user_id=? AND code=?", user_id, code):
        return False
    db.run("INSERT INTO achievements(user_id, code) VALUES (?,?)", user_id, code)
    return True


def passed_count(user_id: int) -> int:
    return db.one("SELECT COUNT(*) c FROM progress WHERE user_id=? AND status='passed'", user_id)["c"]


def update_streak(user: dict, today: dt.date) -> int:
    last = dt.date.fromisoformat(user["last_read_date"]) if user["last_read_date"] else None
    if last == today:
        streak = user["streak"]
    elif last == today - dt.timedelta(days=1):
        streak = user["streak"] + 1
    else:
        streak = 1
    db.run("UPDATE users SET streak=?, best_streak=MAX(best_streak, ?), last_read_date=? WHERE id=?",
           streak, streak, today.isoformat(), user["id"])
    return streak


def reward(user_id: int, book_id: str, n: int, result: dict, mode: str, voice: bool,
           prediction_score: float, today: dt.date | None = None) -> dict:
    """Начисляем баллы/жетоны, открываем следующую главу, выдаём значки."""
    today = today or dt.date.today()
    user = db.one("SELECT * FROM users WHERE id=?", user_id)
    new_badges = []
    before = tulpar_of(user_id)
    streak = update_streak(user, today)
    mult = 1.5 if streak >= 7 else 1.2 if streak >= 3 else 1.0
    points = round((10 + result["trust"] // 20 + (2 if prediction_score >= .5 else 0)) * mult)
    tokens = 1 + (1 if result["trust"] >= 90 else 0)
    db.run("UPDATE progress SET status='passed', trust=?, points=?, passed_at=? "
           "WHERE user_id=? AND book_id=? AND chapter_n=?",
           result["trust"], points, today.isoformat(), user_id, book_id, n)
    db.run("UPDATE users SET points=points+?, tokens=tokens+? WHERE id=?", points, tokens, user_id)
    book = books.get(book_id)
    if n < len(book["chapters"]):
        db.run("INSERT OR IGNORE INTO progress(user_id, book_id, chapter_n, mode) VALUES (?,?,?,?)",
               user_id, book_id, n + 1, mode)
    # значки
    checks = {"first": True, "streak3": streak >= 3, "streak7": streak >= 7,
              "sharp": all(d["ok"] for d in result["check"]["details"]),
              "prophet": prediction_score >= .5, "voice": voice, "paper": mode == "paper",
              "book": n == len(book["chapters"])}
    fakes = db.one("SELECT COUNT(*) c FROM attempts WHERE user_id=? AND details LIKE '%\"fake_ok\": true%'",
                   user_id)["c"]
    checks["fakehunter"] = fakes >= 3
    after = tulpar_of(user_id)
    checks["tulpar"] = after["name"] == "Тұлпар"
    for code, ok in checks.items():
        if ok and grant(user_id, code):
            new_badges.append({"code": code, "name": ACHIEVEMENTS[code][0], "desc": ACHIEVEMENTS[code][1]})
    return {"points": points, "tokens": tokens, "streak": streak, "multiplier": mult,
            "badges": new_badges, "tulpar": after, "tulpar_grew": after["level"] > before["level"]}


def week_bounds(today: dt.date) -> tuple[str, str]:
    start = today - dt.timedelta(days=today.weekday())
    return start.isoformat(), (start + dt.timedelta(days=7)).isoformat()


def league(today: dt.date | None = None) -> list[dict]:
    """Честная лига: классы сравниваем по ДОЛЕ учеников, прочитавших главу за неделю,
       а не по сумме баллов (иначе всегда побеждает класс с 2 «ботаниками»)."""
    today = today or dt.date.today()
    a, b = week_bounds(today)
    rows = db.all_("""
      SELECT g.id, g.name, g.school, g.weekly_goal,
        COUNT(DISTINCT u.id) members,
        COUNT(DISTINCT CASE WHEN p.passed_at >= ? AND p.passed_at < ? THEN u.id END) active,
        COUNT(CASE WHEN p.passed_at >= ? AND p.passed_at < ? THEN 1 END) chapters
      FROM groups g LEFT JOIN users u ON u.group_id=g.id AND u.role='student'
      LEFT JOIN progress p ON p.user_id=u.id AND p.status='passed'
      WHERE g.kind='class' GROUP BY g.id""", a, b, a, b)
    for r in rows:
        r["share"] = round(100 * r["active"] / r["members"]) if r["members"] else 0
        goal = r["weekly_goal"] or max(1, r["members"]) * 2
        r["raid"] = {"goal": goal, "done": r["chapters"], "pct": min(100, round(100 * r["chapters"] / goal))}
    rows.sort(key=lambda r: (-r["share"], -r["chapters"]))
    for i, r in enumerate(rows):
        r["place"] = i + 1
    return rows


def personal_week(user_id: int, today: dt.date | None = None) -> dict:
    """Сравнение с самим собой: эта неделя против прошлой."""
    today = today or dt.date.today()
    a, b = week_bounds(today)
    pa = (dt.date.fromisoformat(a) - dt.timedelta(days=7)).isoformat()
    q = "SELECT COUNT(*) c FROM progress WHERE user_id=? AND status='passed' AND passed_at>=? AND passed_at<?"
    return {"this": db.one(q, user_id, a, b)["c"], "last": db.one(q, user_id, pa, a)["c"]}
