import json, math
from pathlib import Path

C = json.loads(Path(__file__).with_name("v1.json").read_text(encoding="utf8"))
SIM = "Simülasyon • resmî uyarı değildir"


def terrain(i):
    return list(C["classes"])[i % 3], [(40 + (i * k) % 61) / 100 for k in (7, 13, 19)]


def rain(i, j):
    return round(
        sum(
            max(0, 1 - abs(j - peak) / width) * height
            for peak, width, height in [
                (54, 8, 3),
                (80 + i % 6, 7, 6 + i % 10),
                (104 + i % 9, 9, 5),
                (132, 5, 3 + i % 5),
            ]
        ),
        1,
    )


def level(score):
    return 5 if score is None else sum(score >= t for t in C["thresholds"])


def risk(series, j, local):
    window = series[j - 71 : j + 1]
    if not local or len(window) != 72 or None in window:
        return None, []
    zone, factors = local
    if None in factors:
        return None, []
    vals = [sum(window[-3:]), sum(window), *factors]
    norm = [min(1, max(0, x / y)) for x, y in zip(vals, C["limits"])]
    a, b, c = C["weights"]
    weights = [a, b] + [c * x for x in C["classes"][zone]]
    terms = dict(
        zip(
            [
                "3 saatlik yağış",
                "72 saatlik yağış",
                "Dere yakınlığı",
                "Alçak alan",
                "Geçirimsizlik",
            ],
            [100 * x * y for x, y in zip(norm, weights)],
        )
    )
    return min(100, round(sum(terms.values()))), [
        f"{k} +{v:.1f}" for k, v in sorted(terms.items(), key=lambda t: -t[1])[:2]
    ]


def plan(regions, budget, sim):
    remaining = budget
    choices = []
    for i, r in enumerate(regions if sim else []):
        zone, local = terrain(i)
        hazard = sum(x * y for x, y in zip(local, C["classes"][zone]))
        exposure = min(1, r["pop"] / C["populationMax"])
        for k, (name, unit, cost, size, check, benefit, value) in enumerate(
            C["projects"]
        ):
            if (i + k) % 5 == 0:
                continue
            capacity = size * (1 + i % 3)
            price = cost * capacity * 100
            utility = sum(
                x * y for x, y in zip(C["priority"], [hazard, exposure, value])
            )
            choices.append(
                dict(
                    place=r["name"],
                    name=name,
                    unit=unit,
                    cost=cost,
                    size=capacity,
                    capacity=capacity,
                    price=price,
                    why=f"{zone} · Y {hazard:.2f} · maruziyet {exposure:.2f} · {benefit} {value} · {check} şart",
                    evidence=SIM,
                    date=C["priceDate"],
                    ratio=utility / price,
                )
            )
    chosen = {}
    for p in sorted(choices, key=lambda p: -p["ratio"]):
        if p["place"] not in chosen and p["price"] <= remaining:
            remaining -= p["price"]
            chosen[p["place"]] = p
    return dict(
        rows=list(chosen.values()),
        spent=budget - remaining,
        left=remaining,
        source=SIM if sim else "Doğrulanmış maliyet ve uygunluk yok",
        scenario=sim,
    )
