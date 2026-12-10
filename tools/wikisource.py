"""Загрузка текстов из Викитеки (общественное достояние) в JSON книги.

python tools/wikisource.py list "Капитанская дочка (Пушкин)/"
python tools/wikisource.py text "<название страницы>"
"""
import json
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

sys.stdout.reconfigure(encoding="utf-8")
UA = {"User-Agent": "KitapSaparyBot/0.1 (educational hackathon prototype)"}


def api(host: str, **params) -> dict:
    params["format"] = "json"
    url = f"https://{host}/w/api.php?" + urllib.parse.urlencode(params)
    for attempt in range(6):
        try:
            time.sleep(2)  # бережно к серверам Викитеки
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30) as r:
                return json.load(r)
        except urllib.error.HTTPError as e:
            if e.code != 429:
                raise
            time.sleep(10 * (attempt + 1))
    raise RuntimeError("Викитека не отвечает")


def list_pages(prefix: str, host="ru.wikisource.org") -> list[str]:
    d = api(host, action="query", list="prefixsearch", pssearch=prefix, pslimit=100)
    return [x["title"] for x in d["query"]["prefixsearch"]]


def page_text(title: str, host="ru.wikisource.org") -> str:
    """HTML страницы → чистые абзацы."""
    d = api(host, action="parse", page=title, prop="text", disablelimitreport=1)
    html = d["parse"]["text"]["*"]
    html = re.sub(r"<(style|script|table)[^>]*>.*?</\1>", "", html, flags=re.S)
    html = re.sub(r'<sup[^>]*class="reference".*?</sup>', "", html, flags=re.S)
    paras = re.findall(r"<p[^>]*>(.*?)</p>", html, flags=re.S)
    out = []
    for p in paras:
        t = re.sub(r"<[^>]+>", "", p)
        t = (t.replace("&#160;", " ").replace("&nbsp;", " ").replace("&#32;", " ")
             .replace("&quot;", '"').replace("&amp;", "&").replace("&lt;", "<").replace("&gt;", ">"))
        t = re.sub(r"\s+", " ", t).strip()
        if t:
            out.append(t)
    return "\n\n".join(out)


if __name__ == "__main__":
    cmd, arg = sys.argv[1], sys.argv[2]
    host = sys.argv[3] if len(sys.argv) > 3 else "ru.wikisource.org"
    if cmd == "list":
        print("\n".join(list_pages(arg, host)))
    else:
        print(page_text(arg, host))
