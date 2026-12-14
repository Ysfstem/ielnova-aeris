import csv, json, subprocess, threading, time, sqlite3, os
from pathlib import Path
from .model import *


def table(name):
    with open("veri/" + name + ".csv", encoding="utf-8-sig") as f:
        return list(csv.DictReader(f))


points = json.loads(Path("moduller/hava72/points.json").read_text(encoding="utf8"))
pop = {r["ilce"]: r for r in table("ilce_2025")}
layers = json.loads(Path("backend/layers.json").read_text(encoding="utf8"))
regions = [
    dict(
        name=n,
        geo=layers[n] if (layers[n]["lat"], layers[n]["lon"]) == (x, y) else None,
        lat=x,
        lon=y,
        pop=int(pop[n]["nufus_2025"]),
        density=int(pop[n]["yaklasik_kisi_km2"]),
        areas=[a["mahalle"] for a in table("mahalle_2025") if a["ilce"] == n],
    )
    for n, x, y in points
]


def bridge(mode):
    return json.loads(
        subprocess.check_output(
            ["node", "backend/bridge.mjs", mode], timeout=25, stderr=subprocess.PIPE
        )
    )


archive = bridge("archive")
lock = threading.Lock()
retry = 0
delay = 30


def fresh(now, at, ref):
    return 0 <= now - at < 900 and now // 3600 == ref // 3600


def load(mode):
    global retry, delay
    if mode != "live":
        return archive, None, False
    if os.getenv("OFFLINE"):
        raise ValueError("Çevrimdışı oturumda canlı sorgu kapalı.")
    with lock, sqlite3.connect(os.getenv("AERIS_DB", "aeris.db")) as db:
        db.execute(
            "create table if not exists cache(id integer primary key, at integer, ref integer, body text)"
        )
        hit = db.execute("select at,ref,body from cache").fetchone()
        now = int(time.time())
        if hit and fresh(now, *hit[:2]):
            return json.loads(hit[2]), hit[0], False
        if now >= retry:
            try:
                rows = bridge("live")
                ref = next(w["hourly"]["time"][72] for w in rows if "hourly" in w)
                at = int(time.time())
                db.execute(
                    "replace into cache values(1,?,?,?)", (at, ref, json.dumps(rows))
                )
                delay = 30
                return rows, at, not fresh(at, at, ref)
            except (subprocess.SubprocessError, ValueError, StopIteration, OSError):
                retry = time.time() + delay
                delay = min(600, delay * 2)
        if hit:
            return json.loads(hit[2]), hit[0], True
        raise ValueError("Canlı kaynak yanıt vermedi. Biraz sonra yeniden deneyin.")


def weather(mode, admin=False):
    hybrid = mode == "hybrid"
    rows, at, stale = load("live" if hybrid else mode)
    sim = mode == "sim"
    scenario = sim or hybrid
    ref = next(w["hourly"]["time"][72] for w in rows if "hourly" in w)
    result = []
    for i, w in enumerate(rows):
        h = w.get("hourly", {})
        series = (
            [rain(i, j) for j in range(145)]
            if sim
            else h.get("precipitation", [None] * 145)
        )

        def total(start, length=72):
            a = series[start : start + length]
            return None if None in a else round(sum(a), 2)

        same = (
            []
            if sim
            else [
                regions[k]["name"]
                for k, v in enumerate(rows)
                if i != k
                and w.get("modelPoint")
                and v.get("modelPoint") == w["modelPoint"]
            ]
        )
        physical = surface(i) if scenario and not stale and not w.get("error") else None
        pond = runoff(series, physical) if physical else [None] * 145
        hours = []
        for j in range(73, 145):
            score, why = risk(series, j, terrain(i) if physical else None, pond[j])
            d = dict(
                t=ref + (j - 72) * 3600,
                rain=series[j],
                pond=pond[j],
                rain3=total(j - 2, 3),
                rain72=total(j - 71),
                gust=None if sim else h.get("wind_gusts_10m", [None] * 145)[j],
                level=level(score),
                wind=12 + i % 20 if sim else h.get("wind_speed_10m", [None] * 145)[j],
                direction=i * 43 % 360
                if sim
                else h.get("wind_direction_10m", [None] * 145)[j],
                prob=None
                if sim
                else h.get("precipitation_probability", [None] * 145)[j],
            )
            if admin:
                d.update(score=score, why=why)
            hours.append(d)
        result.append(
            dict(
                hours=hours,
                physical=physical,
                past=total(1),
                future=total(73),
                same=same,
                error=w.get("error"),
                cell=None if sim else w.get("modelPoint"),
                missing=["Olasılık"]
                if sim
                else ["D", "A", "G"]
                + [k for k, v in w.get("missing", {}).items() if v],
            )
        )
    out = dict(
        rows=result,
        ref=ref,
        received=at,
        scope="İstanbul · yaklaşık ilçe noktaları",
        scenario=scenario,
        mode=mode,
        simulationLabel=SIM if scenario else None,
        weatherSource="synthetic"
        if sim
        else ("archive" if mode == "archive" else "live"),
        riskSource="synthetic" if scenario and not stale else None,
        source=SIM if sim else "Open-Meteo · Hava72 V3",
        status="Eski veri"
        if stale
        else {
            "sim": "Senaryo",
            "archive": "Arşiv",
            "live": "Canlı",
            "hybrid": "Canlı + senaryo",
        }[mode],
    )
    if admin:
        out.update(
            events=table("sel_vakalari"),
            climate=table("iklim"),
            teams=[
                dict(kind=name, state=s, base=(i * 7 + j * 4) % 39, mobile=j != 2)
                for i, name in enumerate(
                    [
                        "İtfaiye",
                        "Ambulans",
                        "Trafik polisi",
                        "İSKİ",
                        "Belediye iş makineleri",
                        "AFAD",
                    ]
                )
                for j, s in enumerate(["Uygun", "Görevde", "Hizmet dışı"])
            ]
            if scenario
            else [],
        )
    return out
