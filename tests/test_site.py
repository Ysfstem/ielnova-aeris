import unittest, tempfile, secrets, os
from unittest.mock import patch
from fastapi.testclient import TestClient

tmp = tempfile.TemporaryDirectory()
os.environ.update(AERIS_DB=tmp.name + "/test.db", AERIS_PASSWORD=secrets.token_hex(18))
os.environ.pop("OFFLINE", None)
from backend.main import *
from backend import data

client = TestClient(app)
headers = {"x-aeris": "1"}


class Site(unittest.TestCase):
    def test_places(self):
        assert (
            len(regions) == len(pop) == 39
            and sum(r["pop"] for r in regions) == 15754053
        )
        assert sum(len(r["areas"]) for r in regions) == 5

    def test_archive(self):
        a = weather("archive")
        assert len(set(tuple(w["modelPoint"]) for w in archive)) == 26
        assert "Beyoğlu" in a["rows"][19]["same"]
        for w, r in zip(archive, a["rows"]):
            assert (r["past"], r["future"]) == (w["past72hRain"], w["next72hRain"])
            assert len(r["hours"]) == 72 and r["hours"][0]["wind"] is None

    def test_hour(self):
        assert (
            fresh(3599, 3580, 0)
            and not fresh(3600, 3580, 0)
            and not fresh(1800, 800, 0)
        )

    def test_outage(self):
        with (
            patch("backend.data.bridge", side_effect=OSError),
            patch("backend.data.retry", 0),
        ):
            assert client.get("/api/weather?mode=live").status_code == 503

    def test_missing(self):
        assert risk([None] * 145, 75, terrain(1))[0] is None
        assert risk([1] * 145, 75, None)[0] is None

    def test_limits(self):
        assert [level(k) for k in (0, 19, 20, 39, 40, 59, 60, 79, 80, 100, None)] == [
            0,
            0,
            1,
            1,
            2,
            2,
            3,
            3,
            4,
            4,
            5,
        ]
        assert risk([100] * 145, 100, ("Dere", [1] * 3))[0] == 100

    def test_future(self):
        a = [1] * 145
        before = risk(a, 80, terrain(9))
        a[81] = 900
        assert before == risk(a, 80, terrain(9))

    def test_population(self):
        before = weather("sim", True)["rows"][0]
        with patch.dict(regions[0], pop=999999):
            assert before == weather("sim", True)["rows"][0]

    def test_budget(self):
        for b in (0, 1, 100000000, 10**12):
            p = plan(regions, b, True)
            assert p == plan(regions, b, True)
            assert (
                sum(x["price"] for x in p["rows"]) == p["spent"] == b - p["left"] <= b
            )
            assert len({x["place"] for x in p["rows"]}) == len(p["rows"])
            assert all(x["size"] <= x["capacity"] for x in p["rows"])
        assert plan(regions, b, False)["left"] == b

    def test_session(self):
        op = "/api/municipality/operations"
        assert client.get(op).status_code == 401
        login = {"password": os.environ["AERIS_PASSWORD"]}
        assert client.post("/api/login", json=login).status_code == 403
        assert client.post("/api/login", json=login, headers=headers).status_code == 200
        assert client.get(op).status_code == 200
        for x in [-1, "3", True, 1.2]:
            assert (
                client.post(
                    "/api/municipality/plan",
                    headers=headers,
                    json=dict(mode="sim", cents=x),
                ).status_code
                == 422
            )
        assert client.post("/api/logout", headers=headers).status_code == 200
        assert client.get(op).status_code == 401

    def test_api(self):
        assert client.get("/api/unknown").status_code == 404
        assert (
            "score"
            not in client.get("/api/risk?mode=sim").json()["rows"][0]["hours"][0]
        )


class Geography(unittest.TestCase):
    def test_coverage(self):
        boundaries = json.loads(
            Path("frontend/districts.json").read_text(encoding="utf8")
        )
        assert (
            {f["properties"]["name"] for f in boundaries["features"]}
            == set(pop)
            == set(layers)
        )
        assert len(boundaries["features"]) == 39
        for r in regions:
            g = r["geo"]
            assert 0 <= g["riverM"] < 50000 and g["slope"] >= 0
            assert 0 <= sum(g[k] for k in ("vegetation", "water", "built")) <= 100.2
        assert not layers["Şile"]["inside"]


class RealSources(unittest.TestCase):
    def test_live_never_uses_scenario(self):
        import copy

        rows = copy.deepcopy(archive)
        rows[0]["hourly"]["precipitation"][73] = None
        rows[1] = {"error": "Nokta geçersiz"}
        with (
            patch("backend.data.load", return_value=(rows, 123, True)),
            patch("backend.data.rain", side_effect=AssertionError),
            patch("backend.data.terrain", side_effect=AssertionError),
        ):
            d = weather("live", True)
        assert d["status"] == "Eski veri" and not d["scenario"] and not d["teams"]
        assert d["rows"][0]["future"] is None
        h = d["rows"][0]["hours"][0]
        assert all(
            h[key] is None
            for key in ["rain", "rain3", "rain72", "gust", "wind", "prob", "score"]
        )
        assert all(
            h["score"] is None and h["rain"] is None for h in d["rows"][1]["hours"]
        )

    def test_rolling_totals(self):
        d = weather("archive")
        for i, row in enumerate(d["rows"]):
            series = archive[i]["hourly"]["precipitation"]
            for j, h in enumerate(row["hours"], 73):
                assert h["rain3"] == round(sum(series[j - 2 : j + 1]), 2)
                assert h["rain72"] == round(sum(series[j - 71 : j + 1]), 2)

    def test_season(self):
        now = 1797251585
        days = season.months(now)
        assert days == ["2026-12-01", "2027-01-01", "2027-02-01"]
        payload = dict(
            latitude=41,
            longitude=29,
            monthly_units=dict(time="iso8601", precipitation_mean="mm"),
            monthly=dict(time=days, precipitation_mean=[0, None, 42]),
        )
        parsed = season.parse(payload, now)
        assert [r["mm"] for r in parsed["rows"]] == [0, None, 42]
        assert parsed["missing"] == days[1:2] and not parsed["scenario"]
        payload["monthly_units"]["precipitation_mean"] = "cm"
        with self.assertRaises(ValueError):
            season.parse(payload, now)

    def test_season_offline(self):
        assert client.get("/api/municipality/season").status_code == 401
        with (
            patch.dict(os.environ, OFFLINE="1"),
            patch("backend.season.httpx.get") as call,
        ):
            with self.assertRaises(ValueError):
                season.forecast()
            call.assert_not_called()


class Scenario(unittest.TestCase):
    def test_runoff(self):
        p = surface(4)
        assert runoff([10, None, 1], p)[1:] == [None, None]
        assert (
            runoff([12] * 5, dict(p, drain=1))[-1]
            > runoff([12] * 5, dict(p, drain=5))[-1]
        )
        assert (
            runoff([12] * 5, dict(p, sealed=0.9))[-1]
            > runoff([12] * 5, dict(p, sealed=0.4))[-1]
        )
        assert weather("archive")["rows"][0]["physical"] is None
        assert weather("archive")["rows"][0]["hours"][0]["pond"] is None

    def test_portfolio(self):
        spent, rows = allocate(
            [
                [dict(price=4, utility=5), dict(price=6, utility=7)],
                [dict(price=5, utility=6)],
            ],
            10,
        )
        assert spent == 9 and len(rows) == 2
        assert len({p["name"] for p in plan(regions, 100000000, True)["rows"]}) > 1


class Hybrid(unittest.TestCase):
    def test_preserves_forecast(self):
        import copy

        rows = copy.deepcopy(archive)
        h = rows[19]["hourly"]
        for k, v in dict(
            wind_direction_10m=237,
            wind_speed_10m=18.2,
            wind_gusts_10m=32,
            precipitation_probability=84,
            precipitation=7.1,
        ).items():
            h[k][73] = v
        with (
            patch("backend.data.load", return_value=(rows, 987, False)) as loader,
            patch("backend.data.rain", side_effect=AssertionError),
        ):
            original = weather("live", True)
            d = weather("hybrid", True)
            loader.assert_called_with("live")
        assert (
            d["scenario"]
            and d["weatherSource"] == "live"
            and d["riskSource"] == "synthetic"
        )
        assert d["source"] == original["source"] and d["received"] == 987
        assert d["teams"] and not original["teams"]
        for r, o in zip(d["rows"], original["rows"]):
            for k in ["cell", "same", "past", "future", "missing"]:
                assert r[k] == o[k]
            for a, b in zip(r["hours"], o["hours"]):
                for k in [
                    "rain",
                    "wind",
                    "direction",
                    "gust",
                    "prob",
                    "rain3",
                    "rain72",
                    "t",
                ]:
                    assert a[k] == b[k]
                assert a["score"] is not None and b["score"] is None

    def test_stale_and_missing(self):
        import copy

        rows = copy.deepcopy(archive)
        rows[0]["hourly"]["precipitation"][73] = None
        rows[1] = {"error": "Geçersiz"}
        for stale in [True, False]:
            with patch("backend.data.load", return_value=(rows, 123, stale)):
                d = weather("hybrid", True)
            for r in d["rows"] if stale else d["rows"][:2]:
                assert all(h["score"] is None and h["pond"] is None for h in r["hours"])

    def test_hybrid_offline(self):
        with patch.dict(os.environ, OFFLINE="1"):
            assert client.get("/api/weather?mode=hybrid").status_code == 503

    def test_no_public_scores(self):
        with patch("backend.data.load", return_value=(archive, 123, False)):
            d = client.get("/api/weather?mode=hybrid").json()
            assert "score" not in d["rows"][0]["hours"][0]
            assert "teams" not in d
