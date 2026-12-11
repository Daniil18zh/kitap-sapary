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


SCHOOL = "Школа №35, Экибастуз"


def demo_classes() -> None:
    """Три 8-х класса с учениками и прогрессом за неделю — чтобы лига выглядела живой на демо."""
    db.run("UPDATE groups SET school=? WHERE school=?", SCHOOL, "Школа №12, Экибастуз")  # старые базы
    if db.one("SELECT 1 FROM groups"):
        return
    rnd = random.Random(42)
    today = dt.date.today()
    plan = {"8 «А»": (12, 0.75), "8 «Б»": (14, 0.5), "8 «В»": (11, 0.35)}
    nicks = ["Айгерим", "Нурсултан", "Дана", "Алихан", "Мадина", "Ерлан", "Аружан", "Тимур", "Камила",
             "Арман", "Жанель", "Данияр", "Сабина", "Ильяс", "Томирис", "Руслан", "Амина", "Батыр"]
    for name, (size, share) in plan.items():
        gid = db.run("INSERT INTO groups(name, school) VALUES (?, ?)", name, SCHOOL)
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


DEMO_KID = "Айгерим"
# Демо-семья. Здесь удобно поправить данные перед защитой: имена, сколько глав прочитал каждый.
#            ник              роль       кто      глав  интересы
DEMO_PEOPLE = [(DEMO_KID,        "student", "child",   3, ["приключения", "любовь", "история"]),
               ("Мама Сауле",    "parent",  "mom",     2, []),
               ("Папа Ерлан",    "parent",  "dad",     1, []),
               ("Әже Роза",      "parent",  "grandma", 1, []),
               ("Брат Данияр",   "parent",  "brother", 2, [])]
# Одно семейное задание уже обсудили (гл. 2) — значит, после второго тұлпар Айгерим вырастет прямо на защите.
DEMO_QUEST = ("Мама Сауле", 2, "Почему Гринёв подарил вожатому заячий тулуп, хотя Савельич был против?",
              "Потому что вожатый спас их в буран, а Гринёв не хотел быть неблагодарным. И это потом спасёт ему жизнь!")


def demo_family() -> None:
    """Демо-семья для показа: Айгерим (8 «А») читает «Капитанскую дочку» с мамой, папой, әже и братом.
       Код семьи DEM-777 — им можно войти на втором телефоне как родственник."""
    f = db.one("SELECT id FROM families WHERE code=?", DEMO_FAMILY_CODE)
    if f and len(db.all_("SELECT 1 FROM users WHERE family_id=?", f["id"])) >= len(DEMO_PEOPLE):
        return
    reset_demo_family()


def reset_demo_family() -> None:
    """Вернуть демо-семью в исходное состояние (перед каждой репетицией и перед защитой)."""
    f = db.one("SELECT id FROM families WHERE code=?", DEMO_FAMILY_CODE)
    if f:
        ids = [u["id"] for u in db.all_("SELECT id FROM users WHERE family_id=? AND pin_hash IS NULL", f["id"])]
        for uid in ids:
            for table in ("progress", "achievements", "attempts", "reactions", "tickets", "sessions", "quote_answers"):
                db.run(f"DELETE FROM {table} WHERE user_id=?", uid)
            db.run("DELETE FROM users WHERE id=?", uid)
        db.run("UPDATE users SET family_id=NULL WHERE family_id=?", f["id"])  # чужие аккаунты с паролем просто выходят из семьи
        for table in ("family_notes", "family_quests"):
            db.run(f"DELETE FROM {table} WHERE family_id=?", f["id"])
        db.run("DELETE FROM families WHERE id=?", f["id"])
    book = "kapitanskaya-dochka"
    today = dt.date.today()
    monday = today - dt.timedelta(days=today.weekday())
    fid = db.run("INSERT INTO families(code, name, book_id) VALUES (?,?,?)", DEMO_FAMILY_CODE, "Семья Айгерим", book)
    gid = (db.one("SELECT id FROM groups WHERE name='8 «А»'") or {}).get("id")
    ids = {}
    for nick, role, rel, k, ints in DEMO_PEOPLE:
        uid = db.run("INSERT INTO users(nick, group_id, role, family_id, relation, interests, points, tokens, streak, best_streak, last_read_date) "
                     "VALUES (?,?,?,?,?,?,?,?,?,?,?)", nick, gid if role == "student" else None, role, fid, rel,
                     db.dumps(ints), 16 * k, k + 1, k, k, today.isoformat() if k else None)
        for n in range(1, k + 1):
            day = min(today, monday + dt.timedelta(days=n - 1)).isoformat()
            db.run("INSERT INTO progress(user_id, book_id, chapter_n, status, trust, points, passed_at) VALUES (?,?,?,?,?,?,?)",
                   uid, book, n, "passed", 80 + 4 * n, 16, day)
        db.run("INSERT INTO progress(user_id, book_id, chapter_n) VALUES (?,?,?)", uid, book, k + 1)
        for code in (["first", "together"] if k else []):
            db.run("INSERT OR IGNORE INTO achievements(user_id, code) VALUES (?,?)", uid, code)
        ids[nick] = uid
    kid, mom, dad = ids[DEMO_KID], ids["Мама Сауле"], ids["Папа Ерлан"]
    notes = [(mom, 1, "Береги честь смолоду — мне это бабушка тоже говорила. Обсудим за ужином?", "❤️"),
             (kid, 2, "Савельич такой смешной! Мам, дочитай вторую главу 😊", "😂"),
             (mom, 2, "Дочитала! Вожатый — непростой человек, вот увидишь.", "🤔"),
             (dad, 1, "Начал читать в обед. Отец Гринёва строгий, как мой дед.", "🔥"),
             (ids["Әже Роза"], 1, "Я эту книгу в школе читала. Савельич — как наш старый сосед Мұхтар-ата.", "❤️")]
    for uid, n, text, emo in notes:
        db.run("INSERT INTO family_notes(family_id, user_id, book_id, chapter_n, text, emoji) VALUES (?,?,?,?,?,?)",
               fid, uid, book, n, text, emo)
    who, n, q, ans = DEMO_QUEST
    db.run("""INSERT INTO family_quests(family_id, kid_id, from_id, book_id, chapter_n, question, answer, reaction, status, answered_at, done_at)
              VALUES (?,?,?,?,?,?,?,'❤️','done',CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)""", fid, kid, ids[who], book, n, q, ans)
    db.run("INSERT OR IGNORE INTO achievements(user_id, code) VALUES (?, 'family')", kid)


if __name__ == "__main__":
    db.init()
    print("Паков загружено:", load_packs())
    demo_classes()
    demo_family()
    print("Демо-классы и демо-семья готовы")
