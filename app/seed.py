"""Начальные данные: банк вопросов (подготовлен с Claude и проверен) + демо-классы для лиги.
Запуск вручную: uv run python -m app.seed  (сервер вызывает load_packs() при старте)."""
import datetime as dt
import json
import random
from pathlib import Path

from app import checker, db

PACKS_DIR = Path(__file__).resolve().parent.parent / "data" / "packs"


def load_packs() -> int:
    """Загружает готовые паки в БД, если их там ещё нет. Каждый пак проверяется нашим валидатором."""
    added = 0
    for f in PACKS_DIR.glob("*.json"):
        for n, pack in json.loads(f.read_text("utf-8")).items():
            if db.one("SELECT 1 FROM packs WHERE book_id=? AND chapter_n=?", f.stem, int(n)):
                continue
            problems = checker.validate_pack(pack, f.stem, int(n))
            if problems:
                raise ValueError(f"{f.stem} гл.{n}: {problems}")
            db.run("INSERT INTO packs VALUES (?,?,?,1,'claude-code')", f.stem, int(n), db.dumps(pack))
            added += 1
    return added


def demo_classes() -> None:
    """Три 8-х класса с учениками и прогрессом за неделю — чтобы лига выглядела живой на демо."""
    if db.one("SELECT 1 FROM groups"):
        return
    rnd = random.Random(42)
    today = dt.date.today()
    plan = {"8 «А»": (12, 0.75), "8 «Б»": (14, 0.5), "8 «В»": (11, 0.35)}
    nicks = ["Айгерим", "Нурсултан", "Дана", "Алихан", "Мадина", "Ерлан", "Аружан", "Тимур", "Камила",
             "Арман", "Жанель", "Данияр", "Сабина", "Ильяс", "Томирис", "Руслан", "Амина", "Батыр"]
    for name, (size, share) in plan.items():
        gid = db.run("INSERT INTO groups(name, school) VALUES (?, 'Школа №12, Экибастуз')", name)
        for i in range(size):
            nick = f"{rnd.choice(nicks)}_{rnd.randint(10, 99)}"
            uid = db.run("INSERT INTO users(nick, group_id) VALUES (?,?)", nick, gid)
            if rnd.random() < share:
                k = rnd.randint(1, 3)
                pts = 0
                for n in range(1, k + 1):
                    day = (today - dt.timedelta(days=rnd.randint(0, today.weekday()))).isoformat()
                    trust = rnd.randint(70, 98)
                    db.run("INSERT INTO progress(user_id, book_id, chapter_n, status, trust, points, passed_at) "
                           "VALUES (?,?,?,?,?,?,?)", uid, "kapitanskaya-dochka", n, "passed", trust, 14, day)
                    pts += 14
                db.run("INSERT OR IGNORE INTO progress(user_id, book_id, chapter_n) VALUES (?,?,?)",
                       uid, "kapitanskaya-dochka", k + 1)
                db.run("UPDATE users SET points=?, tokens=?, streak=? WHERE id=?", pts, k, rnd.randint(1, 5), uid)
    db.run("INSERT INTO users(nick, group_id, role) VALUES ('Учитель Гульнара', 1, 'teacher')")



DEMO_FAMILY_CODE = "DEM-777"


def demo_family() -> None:
    """Демо-семья для показа: Айгерим (8 «А») читает «Капитанскую дочку» вместе с мамой и папой.
       Код семьи DEM-777 — им можно войти на втором телефоне как родственник."""
    if db.one("SELECT 1 FROM families WHERE code=?", DEMO_FAMILY_CODE):
        return
    book = "kapitanskaya-dochka"
    today = dt.date.today()
    monday = today - dt.timedelta(days=today.weekday())
    fid = db.run("INSERT INTO families(code, name, book_id) VALUES (?,?,?)", DEMO_FAMILY_CODE, "Семья Айгерим", book)
    gid = (db.one("SELECT id FROM groups WHERE name='8 «А»'") or {}).get("id")
    people = [("Айгерим", "student", "child", gid, 3, ["приключения", "любовь", "история"]),
              ("Мама Сауле", "parent", "mom", None, 2, []),
              ("Папа Ерлан", "parent", "dad", None, 1, [])]
    ids = []
    for nick, role, rel, g, k, ints in people:
        uid = db.run("INSERT INTO users(nick, group_id, role, family_id, relation, interests, points, tokens, streak, best_streak) "
                     "VALUES (?,?,?,?,?,?,?,?,?,?)", nick, g, role, fid, rel, db.dumps(ints), 16 * k, k + 1, k, k)
        for n in range(1, k + 1):
            day = min(today, monday + dt.timedelta(days=n - 1)).isoformat()
            db.run("INSERT INTO progress(user_id, book_id, chapter_n, status, trust, points, passed_at) VALUES (?,?,?,?,?,?,?)",
                   uid, book, n, "passed", 80 + 4 * n, 16, day)
        db.run("INSERT INTO progress(user_id, book_id, chapter_n) VALUES (?,?,?)", uid, book, k + 1)
        for code in ["first"] + (["together"] if k else []):
            db.run("INSERT OR IGNORE INTO achievements(user_id, code) VALUES (?,?)", uid, code)
        ids.append(uid)
    notes = [(ids[1], 1, "Береги честь смолоду — мне это бабушка тоже говорила. Обсудим за ужином?", "❤️"),
             (ids[0], 2, "Савельич такой смешной! Мам, дочитай вторую главу 😊", "😂"),
             (ids[1], 2, "Дочитала! Вожатый — непростой человек, вот увидишь.", "🤔"),
             (ids[2], 1, "Начал читать в обед. Отец Гринёва строгий, как мой дед.", "🔥")]
    for uid, n, text, emo in notes:
        db.run("INSERT INTO family_notes(family_id, user_id, book_id, chapter_n, text, emoji) VALUES (?,?,?,?,?,?)",
               fid, uid, book, n, text, emo)


if __name__ == "__main__":
    db.init()
    print("Паков загружено:", load_packs())
    demo_classes()
    demo_family()
    print("Демо-классы и демо-семья готовы")
