from fastapi import FastAPI, Request, Response, HTTPException, Depends
from fastapi.responses import FileResponse, JSONResponse
from fastapi.staticfiles import StaticFiles
from fastapi.exceptions import RequestValidationError
from pydantic import BaseModel, Field, ConfigDict
from typing import Literal
import secrets, hashlib, hmac, getpass
from .data import *
from . import season

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
Mode = Literal["archive", "live", "sim", "hybrid"]
sessions = {}
attempts = {}
guard = threading.Lock()


def digest(p, s):
    return hashlib.pbkdf2_hmac("sha256", p.encode(), s, 600000)


def setup():
    with sqlite3.connect(os.getenv("AERIS_DB", "aeris.db")) as db:
        db.execute("create table if not exists auth(s blob,h blob)")
        row = db.execute("select * from auth").fetchone()
        if row:
            return row
        p = os.getenv("AERIS_PASSWORD") or getpass.getpass(
            "Yeni belediye parolası (en az 10 karakter): "
        )
        if not 10 <= len(p) <= 256:
            raise SystemExit("Parola 10–256 karakter olmalı.")
        salt = secrets.token_bytes(32)
        row = salt, digest(p, salt)
        db.execute("insert into auth values(?,?)", row)
        return row


salt, hashed = setup()


@app.exception_handler(RequestValidationError)
async def invalid(req, exc):
    return JSONResponse({"detail": "Girdi geçersiz. Modu ve tutarı kontrol edin."}, 422)


@app.middleware("http")
async def csrf(req: Request, next):
    if req.method != "GET" and (
        req.headers.get("x-aeris") != "1"
        or req.headers.get("sec-fetch-site") == "cross-site"
    ):
        return JSONResponse({"detail": "İstek doğrulanamadı."}, 403)
    resp = await next(req)
    resp.headers["Cache-Control"] = "no-store"
    return resp


def authorized(req: Request):
    sid = req.cookies.get("aeris")
    if sessions.get(sid, 0) <= time.time():
        raise HTTPException(401, "Belediye girişi gerekli.")
    return sid


class Login(BaseModel):
    password: str = Field(max_length=256)


@app.post("/api/login")
def login(body: Login, req: Request, response: Response):
    ip = req.client.host
    with guard:
        now = time.time()
        attempts[ip] = [t for t in attempts.get(ip, []) if t > now - 300]
        if len(attempts[ip]) >= 5:
            raise HTTPException(429, "Beş dakika sonra tekrar deneyin.")
        if not hmac.compare_digest(digest(body.password, salt), hashed):
            attempts[ip].append(now)
            raise HTTPException(401, "Parola hatalı.")
        attempts[ip] = []
        sid = secrets.token_urlsafe(32)
        sessions[sid] = now + 3600
        response.set_cookie(
            "aeris",
            sid,
            max_age=3600,
            httponly=True,
            samesite="strict",
            secure=req.url.scheme == "https",
        )
        return {"ok": True}


@app.post("/api/logout")
def logout(response: Response, sid=Depends(authorized)):
    sessions.pop(sid, None)
    response.delete_cookie("aeris")
    return {"ok": True}


@app.get("/api/health")
def health():
    return {"ok": True, "offline": bool(os.getenv("OFFLINE"))}


@app.get("/api/regions")
def locations():
    return regions


@app.get("/api/weather")
@app.get("/api/risk")
def report(mode: Mode = "archive"):
    try:
        return weather(mode)
    except ValueError as e:
        raise HTTPException(503, str(e))


@app.get("/api/municipality/operations")
def operations(mode: Mode = "archive", sid=Depends(authorized)):
    try:
        return weather(mode, True)
    except ValueError as e:
        raise HTTPException(503, str(e))


@app.get("/api/municipality/season")
def seasonal(sid=Depends(authorized)):
    try:
        return season.forecast()
    except ValueError:
        raise HTTPException(
            503, "Mevsimlik model verisi alınamadı. Tahmin gösterilmiyor."
        )


class Budget(BaseModel):
    model_config = ConfigDict(extra="forbid")
    mode: Mode
    cents: int = Field(strict=True, ge=0, le=10**14)


@app.post("/api/municipality/plan")
def invest(body: Budget, sid=Depends(authorized)):
    return plan(regions, body.cents, body.mode in ("sim", "hybrid"))


app.mount("/assets", StaticFiles(directory="frontend/dist/assets", check_dir=False))


@app.get("/{path:path}")
def home(path: str):
    if path.split("/")[0] == "api":
        raise HTTPException(404, "Bilinmeyen uç.")
    return FileResponse("frontend/dist/index.html")
