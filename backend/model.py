import json, math
from pathlib import Path

C = json.loads(Path(__file__).with_name("v1.json").read_text(encoding="utf8"))
SIM = "Simülasyon • resmî uyarı değildir"


def terrain(i):
    return list(C["classes"])[i % 3], [(40 + (i * k) % 61) / 100 for k in (7, 13, 19)]


def surface(i):
    zone, (river, low, sealed) = terrain(i)
    return dict(
        zone=zone,
        river=river,
        low=low,
        sealed=sealed,
        drain=2 + (i * 17 % 85) / 10,
        source=SIM,
    )


def runoff(series, params):
    # Yalnız simülasyon. Saat sonunda yüzeyde kalan eşdeğer su (mm).
    stored = 0
    out = []
    for mm in series:
        if mm is None or stored is None:
            stored = None
        else:
            stored = max(
                0, stored + mm * (0.25 + 0.75 * params["sealed"]) - params["drain"]
            )
        out.append(None if stored is None else round(stored, 2))
    return out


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


def risk(series, j, local, pond=0):
    window = series[j - 71 : j + 1]
    if pond is None or not local or len(window) != 72 or None in window:
        return None, []
    zone, factors = local
    if None in factors:
        return None, []
    vals = [sum(window[-3:]), sum(window), *factors]
    norm = [min(1, max(0, x / y)) for x, y in zip(vals, C["limits"])]
    a, b, c = C["weights"]
    if pond:
        norm[3] = min(1, norm[3] + (1 - norm[3]) * pond / 20)
    weights = [a, b] + [c * x for x in C["classes"][zone]]
    terms = dict(
        zip(
            [
                "3 saatlik yağış",
                "72 saatlik yağış",
                "Dere yakınlığı",
                "Birikim",
                "Geçirimsizlik",
            ],
            [100 * x * y for x, y in zip(norm, weights)],
        )
    )
    return min(100, round(sum(terms.values()))), [
        f"{k} +{v:.1f}" for k, v in sorted(terms.items(), key=lambda t: -t[1])[:2]
    ]


def allocate(groups, budget):
    # İlçe başına en fazla bir alternatif. Aynı maliyette en yüksek toplam faydayı sakla.
    states = {0: (0, [])}
    for options in groups:
        next_states = states.copy()
        for price, (value, chosen) in states.items():
            for opt in options:
                total = price + opt["price"]
                score = value + opt["utility"]
                if total <= budget and score > next_states.get(total, (-1,))[0]:
                    next_states[total] = (score, chosen + [opt])
        states = next_states
    spent = max(states, key=lambda k: (states[k][0], -k))
    return spent, states[spent][1]


def plan(regions, budget, sim):
    groups = []
    for i, r in enumerate(regions if sim else []):
        p = surface(i)
        zone, local = terrain(i)
        river, low, sealed = local
        deficit = 1 - p["drain"] / 12
        hazard = (
            0.75 * sum(x * y for x, y in zip(local, C["classes"][zone]))
            + 0.25 * deficit
        )
        exposure = min(1, r["pop"] / C["populationMax"])
        fit = [deficit, (low + river) / 2, sealed, 1 - abs(sealed - 0.6)]
        options = []
        for k, (name, unit, cost, size, check, benefit, value) in enumerate(
            C["projects"]
        ):
            if (i + k) % 5 == 0 or fit[k] < 0.4:
                continue
            capacity = size * (1 + (i * 7 + k * 5) % 3)
            price = cost * capacity * 100
            impact = value * fit[k]
            utility = sum(
                x * y for x, y in zip(C["priority"], [hazard, exposure, impact])
            )
            options.append(
                dict(
                    place=r["name"],
                    name=name,
                    unit=unit,
                    cost=cost,
                    size=capacity,
                    capacity=capacity,
                    price=price,
                    why=f"{zone} · duyarlılık {hazard:.2f} · maruziyet {exposure:.2f} · {benefit} {impact:.2f} · {check} şart",
                    evidence=SIM,
                    date=C["priceDate"],
                    utility=round(utility * impact * (capacity / size) ** 0.8 * 10000),
                )
            )
        groups.append(options)
    spent, rows = allocate(groups, budget)
    return dict(
        rows=rows,
        spent=spent,
        left=budget - spent,
        source=SIM if sim else "Doğrulanmış maliyet ve uygunluk yok",
        scenario=sim,
    )
