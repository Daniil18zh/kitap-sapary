"""Озвучка глав живыми нейросетевыми голосами ElevenLabs или Яндекс SpeechKit → mp3 для плеера «Слушать главу».

Ключи берутся из файла .env в корне проекта (он не попадает в GitHub). Пример .env:

    ELEVENLABS_API_KEY=...
    ELEVENLABS_VOICE_RU_1=<id голоса>     # id смотрите командой --list-voices
    ELEVENLABS_VOICE_RU_2=<id голоса>
    ELEVENLABS_VOICE_KK_1=<id голоса>
    ELEVENLABS_VOICE_KK_2=<id голоса>
    ELEVENLABS_MODEL=eleven_multilingual_v2   # для казахского попробуйте eleven_v3

    YANDEX_API_KEY=...                    # API-ключ сервисного аккаунта с ролью ai.speechkit-tts.user
    YANDEX_FOLDER_ID=...                  # id каталога в Yandex Cloud
    YANDEX_VOICE_RU_1=alena               # необязательно: свои голоса
    YANDEX_VOICE_RU_2=filipp
    YANDEX_VOICE_KK_1=amira
    YANDEX_VOICE_KK_2=madi

Примеры (из папки проекта):
    uv run python tools/narrate_cloud.py --provider yandex --sample            # 20-секундные пробы всех голосов
    uv run python tools/narrate_cloud.py --provider yandex --lang ru --chapters 1-3
    uv run python tools/narrate_cloud.py --provider yandex --lang kk           # казахские краткие изложения 1–14
    uv run python tools/narrate_cloud.py --provider elevenlabs --list-voices

Что озвучивается: по-русски — оригинал главы, по-казахски — казахский текст главы (data/books_kk), а если его
нет — краткое изложение из data/translations/kk.json. Готовые файлы: app/static/audio/<язык>/voice<1|2>/<книга>/<глава>.mp3
"""
from __future__ import annotations

import argparse
import base64
import json
import re
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
AUDIO = ROOT / "app" / "static" / "audio"
SAMPLES = ROOT / "tools" / "voice_samples"  # пробы голосов, в GitHub не попадают


def load_env() -> dict:
    env = {}
    f = ROOT / ".env"
    if f.exists():
        for line in f.read_text("utf-8").splitlines():
            if "=" in line and not line.lstrip().startswith("#"):
                k, v = line.split("=", 1)
                env[k.strip()] = v.split("#", 1)[0].strip().strip('"').strip("'")
    return env


def post(url: str, headers: dict, body: dict) -> bytes:
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers=headers | {"Content-Type": "application/json"})
    for attempt in range(4):
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return r.read()
        except urllib.error.HTTPError as e:
            msg = e.read().decode("utf-8", "replace")[:400]
            if e.code in (429, 500, 502, 503) and attempt < 3:
                time.sleep(3 * (attempt + 1)); continue
            sys.exit(f"Ошибка {e.code} от сервиса озвучки: {msg}")
        except (urllib.error.URLError, TimeoutError, ConnectionError) as e:  # сеть оборвалась — пробуем ещё раз
            if attempt < 3:
                time.sleep(5 * (attempt + 1)); continue
            sys.exit(f"Нет связи с сервисом озвучки: {e}")
    return b""


def chunks(paragraphs: list[str], limit: int) -> list[str]:
    """Режем текст на куски не длиннее limit знаков, по границам абзацев и предложений."""
    out = []
    for p in paragraphs:
        buf = ""
        for s in re.split(r"(?<=[.!?…;:])\s+", p.strip()):
            if len(s) > limit and buf:
                out.append(buf); buf = ""
            while len(s) > limit:  # очень длинное предложение — режем по запятым/пробелам
                cut = max(s.rfind(", ", 0, limit) + 1, s.rfind(" ", 0, limit))
                out.append(s[:cut].strip()); s = s[cut:].strip()
            if buf and len(buf) + 1 + len(s) > limit:
                out.append(buf); buf = s
            else:
                buf = (buf + " " + s).strip()
        if buf:
            out.append(buf)
    return out


# ---------------- ElevenLabs ----------------
class ElevenLabs:
    limit = 2500

    def __init__(self, env):
        self.key = env.get("ELEVENLABS_API_KEY") or sys.exit("В .env нет ELEVENLABS_API_KEY")
        self.env, self.model = env, env.get("ELEVENLABS_MODEL", "eleven_multilingual_v2")

    def voice(self, lang, n):
        return self.env.get(f"ELEVENLABS_VOICE_{lang.upper()}_{n}") or sys.exit(
            f"В .env нет ELEVENLABS_VOICE_{lang.upper()}_{n}. Выберите голос: --list-voices")

    def list_voices(self):
        req = urllib.request.Request("https://api.elevenlabs.io/v1/voices", headers={"xi-api-key": self.key})
        for v in json.load(urllib.request.urlopen(req, timeout=60))["voices"]:
            labels = ", ".join(f"{k}: {x}" for k, x in (v.get("labels") or {}).items())
            print(f"{v['voice_id']}  {v['name']}  ({labels})")

    def say(self, text, lang, n):
        body = {"text": text, "model_id": self.model,
                "voice_settings": {"stability": 0.5, "similarity_boost": 0.75, "style": 0.15, "use_speaker_boost": True}}
        if self.model in ("eleven_turbo_v2_5", "eleven_flash_v2_5", "eleven_v3"):
            body["language_code"] = lang
        return post(f"https://api.elevenlabs.io/v1/text-to-speech/{self.voice(lang, n)}?output_format=mp3_44100_128",
                    {"xi-api-key": self.key, "Accept": "audio/mpeg"}, body)


# ---------------- Яндекс SpeechKit (API v3, работает и в регионе Казахстан) ----------------
class Yandex:
    limit = 240  # API v3 принимает короткие фразы, поэтому режем мельче
    default = {("ru", 1): "alena", ("ru", 2): "filipp", ("kk", 1): "amira", ("kk", 2): "madi"}

    def __init__(self, env):
        self.key = env.get("YANDEX_API_KEY") or sys.exit("В .env нет YANDEX_API_KEY")
        self.folder = env.get("YANDEX_FOLDER_ID", "")
        self.url = env.get("YANDEX_TTS_URL", "https://tts.api.cloud.yandex.net/tts/v3/utteranceSynthesis")
        self.env = env

    def say(self, text, lang, n):
        voice = self.env.get(f"YANDEX_VOICE_{lang.upper()}_{n}", self.default[(lang, n)])
        headers = {"Authorization": f"Api-Key {self.key}"} | ({"x-folder-id": self.folder} if self.folder else {})
        body = {"text": text, "hints": [{"voice": voice}, {"speed": "0.95"}],
                "outputAudioSpec": {"containerAudio": {"containerAudioType": "MP3"}},
                "loudnessNormalizationType": "LUFS"}
        raw = post(self.url, headers, body).decode()
        # ответ — несколько JSON подряд, в каждом кусок звука в base64
        audio, dec, i = b"", json.JSONDecoder(), 0
        while i < len(raw):
            if raw[i].isspace():
                i += 1; continue
            obj, i = dec.raw_decode(raw, i)
            d = obj.get("result", obj)
            audio += base64.b64decode(d.get("audioChunk", {}).get("data", ""))
        if not audio:
            sys.exit(f"Яндекс не вернул звук. Ответ: {raw[:300]}")
        return audio


def texts(book: str, lang: str, chapters: list[int]) -> dict[int, list[str]]:
    orig = json.loads((ROOT / "data" / "books" / f"{book}.json").read_text("utf-8"))
    if lang == "ru":
        return {c["n"]: [c["title"] + "."] + c["paragraphs"] for c in orig["chapters"] if c["n"] in chapters}
    full = ROOT / "data" / "books_kk" / f"{book}.json"
    if full.exists():
        kk = json.loads(full.read_text("utf-8"))
        return {c["n"]: [c["title"] + "."] + c["paragraphs"] for c in kk["chapters"] if c["n"] in chapters}
    tr = json.loads((ROOT / "data" / "translations" / "kk.json").read_text("utf-8"))["books"][book]["chapters"]
    return {int(n): [c["summary"]] for n, c in tr.items() if int(n) in chapters}


def parse_range(s: str) -> list[int]:
    out = []
    for part in s.split(","):
        a, _, b = part.partition("-")
        out += list(range(int(a), int(b or a) + 1))
    return out


def main():
    ap = argparse.ArgumentParser(description="Озвучка глав голосами ElevenLabs / Яндекс SpeechKit")
    ap.add_argument("--provider", choices=["elevenlabs", "yandex"], required=True)
    ap.add_argument("--book", default="kapitanskaya-dochka")
    ap.add_argument("--lang", choices=["ru", "kk"], default="ru")
    ap.add_argument("--chapters", default="1-14", help="например 1-3 или 1,2,5")
    ap.add_argument("--voices", default="1,2", help="какие голоса озвучивать: 1, 2 или 1,2")
    ap.add_argument("--sample", action="store_true", help="короткие пробы всех голосов в tools/voice_samples")
    ap.add_argument("--list-voices", action="store_true", help="ElevenLabs: показать голоса аккаунта")
    a = ap.parse_args()
    env = load_env()
    tts = ElevenLabs(env) if a.provider == "elevenlabs" else Yandex(env)
    if a.list_voices:
        return tts.list_voices() if a.provider == "elevenlabs" else print("Голоса Яндекса: https://yandex.cloud/ru/docs/speechkit/tts/voices")

    if a.sample:
        SAMPLES.mkdir(parents=True, exist_ok=True)
        for lang in ("ru", "kk"):
            first = next(iter(texts(a.book, lang, [1]).values()))
            text = " ".join(chunks(first[1:] if lang == "ru" else first, tts.limit)[:2])[:400]
            for n in (1, 2):
                out = SAMPLES / f"{a.provider}-{lang}-voice{n}.mp3"
                out.write_bytes(b"".join(tts.say(c, lang, n) for c in chunks([text], tts.limit)))
                print("проба:", out.relative_to(ROOT))
        return

    voices = [int(v) for v in a.voices.split(",")]
    for n, paras in texts(a.book, a.lang, parse_range(a.chapters)).items():
        parts = chunks(paras, tts.limit)
        for v in voices:
            out = AUDIO / a.lang / f"voice{v}" / a.book / f"{n}.mp3"
            out.parent.mkdir(parents=True, exist_ok=True)
            audio = b""
            for i, c in enumerate(parts, 1):
                audio += tts.say(c, a.lang, v)
                print(f"\r{a.lang} голос {v}, глава {n}: {i}/{len(parts)}", end="", flush=True)
            out.write_bytes(audio)
            print(f"  → {out.relative_to(ROOT)} ({len(audio) // 1024} КБ, {sum(map(len, parts))} знаков)")


if __name__ == "__main__":
    main()
