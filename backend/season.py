"""İstanbul referans hücresi için bağımsız mevsimlik model sorgusu."""

import math
import os
import threading
import time
from datetime import datetime, timezone, timedelta
import httpx

URL = "https://seasonal-api.open-meteo.com/v1/seasonal"
PARAMS = dict(
    latitude=41.02,
    longitude=28.94,
    monthly="precipitation_mean",
    models="ecmwf_seas5_ensemble_mean",
)
SOURCE = "ECMWF SEAS5 · Open-Meteo"
lock = threading.Lock()
cache = None
retry = 0


def months(now):
    t = datetime.fromtimestamp(now, timezone(timedelta(hours=3)))
    start = t.year * 12 + t.month - 1
    return [f"{m // 12:04d}-{m % 12 + 1:02d}-01" for m in range(start, start + 3)]


def parse(body, now):
    if (
        body["monthly_units"]["precipitation_mean"] != "mm"
        or body["monthly_units"]["time"] != "iso8601"
    ):
        raise ValueError
    lat, lon = body["latitude"], body["longitude"]
    if not (40.5 < lat < 41.6 and 28.2 < lon < 29.7):
        raise ValueError
    block = body["monthly"]
    series = dict(zip(block["time"], block["precipitation_mean"], strict=True))
    if len(series) != len(block["time"]):
        raise ValueError
    rows = []
    for date in months(now):
        value = series.get(date)
        if type(value) not in (float, int) or not math.isfinite(value) or value < 0:
            value = None
        rows.append(dict(date=date, mm=value))
    if not any(r["mm"] is not None for r in rows):
        raise ValueError
    return dict(
        source=SOURCE,
        cell=[lat, lon],
        received=now,
        scope="İstanbul referans hücresi",
        scenario=False,
        rows=rows,
        missing=[r["date"] for r in rows if r["mm"] is None],
    )


def forecast():
    global cache, retry
    if os.getenv("OFFLINE"):
        raise ValueError
    with lock:
        now = int(time.time())
        if (
            cache
            and 0 <= now - cache["received"] < 21600
            and months(now) == months(cache["received"])
        ):
            return cache
        if now < retry:
            raise ValueError
        try:
            response = httpx.get(URL, params=PARAMS, timeout=10)
            response.raise_for_status()
            cache = parse(response.json(), int(time.time()))
            return cache
        except (httpx.HTTPError, KeyError, TypeError, ValueError, OverflowError):
            retry = now + 180
            raise ValueError from None
