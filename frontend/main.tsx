import { useWeatherMotion } from "./WeatherMotion";
import { Fleet, Watershed, useJourney } from "./Scene";
import { useEffect, useState as state, useRef } from "react";
import { createRoot } from "react-dom/client";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import {
  ResponsiveContainer,
  BarChart,
  LineChart,
  Line,
  Bar,
  XAxis,
  YAxis,
  ReferenceLine,
  Tooltip,
  CartesianGrid,
} from "recharts";
import districts from "./districts.json";
import land from "./land.json";
import { alarm, alternatives, cents } from "./logic.ts";
import "./style.css";
const levels = [
    "Çok düşük",
    "Düşük",
    "Orta",
    "Yüksek",
    "Çok yüksek",
    "Hesaplanamadı",
  ],
  colors = ["#159867", "#edc329", "#ed862e", "#df414d", "#9042bc", "#788598"],
  simText = "Simülasyon • resmî uyarı değildir";
const date = (s: number) => new Date((s + 10800) * 1000).toISOString(),
  hour = (s: number) => date(s).slice(11, 16),
  day = (s: number) => date(s).slice(0, 10).split("-").reverse().join("."),
  when = (s: number) => day(s) + " · " + hour(s);
const money = (v: number) =>
  (v / 100).toLocaleString("tr-TR", {
    minimumFractionDigits: v % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }) + " TL";
async function api(path: string, body?: any) {
  const r = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Aeris": "1" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const d = await r.json();
  if (!r.ok) throw Error(d.detail);
  return d;
}
function Grid({ rows }: any) {
  return (
    <div className="scroll">
      <table>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((v, j) => (
                <td key={j}>{v ?? "—"}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
function MapView({
  motion,
  journey,
  finish,
  regions,
  selected,
  select,
  data,
  index,
  layer,
  teams,
  plan,
  admin,
}: any) {
  const div = useRef(null),
    map = useRef<L.Map>(null);
  useEffect(() => {
    const m = (map.current = L.map(div.current, {
      zoomControl: false,
      attributionControl: false,
      scrollWheelZoom: false,
      zoomSnap: 0.25,
      minZoom: 8,
      maxZoom: 13,
    }).setView([41.035, 28.94], 10.25));
    L.control
      .zoom({ zoomInTitle: "Yakınlaştır", zoomOutTitle: "Uzaklaştır" })
      .addTo(m);
    L.control
      .attribution({ prefix: false })
      .addTo(m)
      .addAttribution(
        'Natural Earth · Hava72 · <a href="https://www.geoboundaries.org/">geoBoundaries 2021</a> · <a href="https://www.openstreetmap.org/copyright">© OpenStreetMap</a>',
      );
    L.geoJSON(land as any, {
      style: {
        fillColor: admin ? "#253d50" : "#eff3e7",
        fillOpacity: 1,
        color: admin ? "#476076" : "#a0c5c2",
        weight: 1.2,
      },
    }).addTo(m);
    const resize = new ResizeObserver(() => m.invalidateSize());
    resize.observe(div.current);
    return () => {
      resize.disconnect();
      m.remove();
    };
  }, [admin]);
  useEffect(() => {
    const m = map.current,
      g = L.layerGroup().addTo(m);
    const r = regions[selected];
    const riskFill = (name) => {
      const i = regions.findIndex((a) => a.name === name);
      return layer === "Risk" && data.scenario
        ? colors[data.rows[i].hours[index].level]
        : layer === "Yatırım" && plan?.rows.some((v) => v.place === name)
          ? "#1cbe99"
          : null;
    };
    L.geoJSON(districts as any, {
      style: (f) => ({
        color:
          f.properties.name === r.name
            ? "#008c81"
            : admin
              ? "#809eb8"
              : "#8a9da3",
        weight: f.properties.name === r.name ? 2 : 1,
        fillColor: riskFill(f.properties.name) || "#008c81",
        fillOpacity: riskFill(f.properties.name)
          ? f.properties.name === r.name
            ? 0.58
            : 0.28
          : f.properties.name === r.name
            ? 0.12
            : 0,
      }),
      onEachFeature: (f, p) => {
        p.on("click", () =>
          select(regions.findIndex((a) => a.name === f.properties.name)),
        );
      },
    }).addTo(g);

    const label = (x, y, name, cls) =>
      L.marker([x, y], {
        interactive: false,
        keyboard: false,
        icon: L.divIcon({ className: cls, html: name, iconSize: [100, 20] }),
      }).addTo(g);
    label(40.9, 28.78, "MARMARA DENİZİ", "sea");
    label(41.25, 29.25, "KARADENİZ", "sea");
    label(41.14, 28.87, "AVRUPA", "continent");
    label(41.085, 29.17, "ANADOLU", "continent");
    regions.forEach((p, i) => {
      const h = data.rows[i].hours[index],
        active = i === selected;
      let value: any = "",
        color = colors[h.level];
      if (layer !== "Risk") {
        value = {
          Yağış: h.rain,
          Birikim: h.pond,
          Drenaj: data.rows[i].physical?.drain,
          Geçirimsizlik: data.rows[i].physical
            ? Math.round(data.rows[i].physical.sealed * 100)
            : null,
          Yoğunluk: p.density,
          "Bitki örtüsü": p.geo?.vegetation,
          Yapılaşma: p.geo?.built,
          "Akarsu mesafesi": p.geo?.riverM,
          "Yüzey eğimi": p.geo?.slope,
          Rakım: p.geo?.elevation,
          Rüzgâr: h.direction == null ? null : h.direction + "°",
          "Geçmiş olaylar": data.events?.some((e) => e.ilce === p.name)
            ? "◆"
            : null,
          Ekipler:
            teams.filter((t) => t.base === i && t.state !== "Hareket halinde")
              .length || null,
          Yatırım: plan?.rows.find((v) => v.place === p.name) ? "₺" : null,
        }[layer];
        color = value == null ? "#788598" : "#087eb4";
      }
      if (layer === "Yağış" && value != null)
        color = value === 0 ? "#607d8b" : "#006fa8";
      const size =
        value === "" || value == null
          ? 16
          : layer === "Yağış" && value === 0
            ? 19
            : 36;
      const marker = L.marker([p.lat, p.lon], {
        title: p.name,
        zIndexOffset: active ? 1500 : 0,
        icon: L.divIcon({
          className: "pin" + (active ? " active" : ""),
          iconSize: [size, size],
          html:
            '<span style="background:' +
            color +
            '">' +
            (layer === "Risk"
              ? ["·", "–", "▲", "!", "!!", "?"][h.level]
              : (value ?? "")) +
            "</span>",
        }),
      })
        .addTo(g)
        .on("click", () => select(i));
      marker.bindTooltip(
        active
          ? "●  " + p.name
          : p.name +
              " · " +
              (layer === "Risk" ? levels[h.level] : (value ?? "—")),
        {
          permanent: active,
          direction: "top",
          offset: [0, -9],
          className: "place",
        },
      );
    });
    return () => {
      g.remove();
    };
  }, [selected, data, index, layer, teams, plan, admin, journey]);
  useEffect(() => {
    const point = regions[selected];
    if (!journey)
      map.current.panTo([point.lat, point.lon], {
        animate: !matchMedia("(prefers-reduced-motion: reduce)").matches,
        duration: 0.35,
      });
  }, [selected, regions, journey, admin]);
  useJourney(map, journey, regions, finish);
  useWeatherMotion(
    map,
    regions,
    data.rows,
    index,
    motion && data.status !== "Eski veri",
    admin,
  );
  return <div ref={div} className="map" />;
}
function Plot({ hours, index, admin, pick, risk }: any) {
  const Chart = risk ? LineChart : BarChart;
  const field = risk ? (admin ? "score" : "level") : "rain";
  const rows = hours.map((h, i) => ({
    ...h,
    level: h.level === 5 ? null : h.level,
    i,
  }));
  const empty = rows.every((h) => h[field] == null);
  return (
    <div className="plot">
      <strong>{risk ? "Sel riski" : "Saatlik yağış · mm"}</strong>
      {empty && <span className="empty">Hesaplanamadı</span>}
      <ResponsiveContainer width="100%" height={145}>
        <Chart
          data={rows}
          onClick={(s) => {
            if (s?.activeTooltipIndex != null) pick(+s.activeTooltipIndex);
          }}
          margin={{ top: 12, right: 18 }}
        >
          <CartesianGrid
            vertical={false}
            strokeDasharray="4 4"
            stroke="#91a8b655"
          />
          <XAxis
            dataKey="i"
            tickFormatter={(i) => hour(hours[i].t)}
            interval={11}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            width={risk && !admin ? 76 : 38}
            domain={risk ? [0, admin ? 100 : 4] : [0, "auto"]}
            tickFormatter={(v) => (risk && !admin ? levels[v] : v)}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            labelFormatter={(i) => when(hours[+i].t)}
            formatter={(v) => (risk && !admin ? levels[+v] : v)}
            contentStyle={{ color: "#123" }}
          />
          {risk ? (
            <Line
              type="linear"
              name="Risk"
              dataKey={field}
              stroke="#0ca58d"
              strokeWidth={3}
              dot={false}
              isAnimationActive={
                !matchMedia("(prefers-reduced-motion: reduce)").matches
              }
              animationDuration={420}
            />
          ) : (
            <Bar
              name="mm"
              dataKey="rain"
              fill="#3487dc"
              radius={[3, 3, 0, 0]}
              isAnimationActive={
                !matchMedia("(prefers-reduced-motion: reduce)").matches
              }
              animationDuration={420}
            />
          )}
          <ReferenceLine x={index} stroke="#eb732c" strokeWidth={2} />
        </Chart>
      </ResponsiveContainer>
    </div>
  );
}
function Ranking({ rows, title }: any) {
  return (
    <section>
      <h3>{title}</h3>
      {rows.length ? (
        <>
          <div className="scroll">
            <BarChart
              layout="vertical"
              width={440}
              height={rows.length * 28 + 35}
              data={rows}
            >
              <XAxis type="number" />
              <YAxis type="category" dataKey="key" width={140} interval={0} />
              <Bar
                dataKey="value"
                fill="#28bca6"
                label={{ position: "insideRight", fill: "#112" }}
                isAnimationActive={
                  !matchMedia("(prefers-reduced-motion: reduce)").matches
                }
                animationDuration={420}
              />
            </BarChart>
          </div>
          <details>
            <summary>Tablo</summary>
            <Grid rows={rows.map((r) => [r.key, r.value])} />
          </details>
        </>
      ) : (
        "Veri yok"
      )}
    </section>
  );
}
function Geography({ reg }: any) {
  const g = reg.geo;
  if (!g) return <p>Bu koordinat için kayıt yok.</p>;
  return (
    <details className="geography">
      <summary>
        Yerel veriler · {g.elevation} m rakım · {g.riverM} m akarsu mesafesi
      </summary>
      <p>
        Statik kaynaklar · {reg.lat}° K, {reg.lon}° D örnek noktası. İlçe
        ortalaması değildir.
      </p>
      <p>
        <a href="https://registry.opendata.aws/copernicus-dem/">
          Copernicus GLO-30 ↗
        </a>{" "}
        · Yüzey eğimi %{g.slope}. Bina ve ağaçlar etkileyebilir.
      </p>
      <p>
        <a href="https://www.hydrosheds.org/products/hydrorivers">
          HydroRIVERS v1 ↗
        </a>{" "}
        · En yakın kayıtlı akarsu hattı. Küçük ve kapalı dereler eksik olabilir.
      </p>
      <p>
        <a href="https://esa-worldcover.org/en/data-access">
          ESA WorldCover 2021 ↗
        </a>{" "}
        · 500 m çevrede bitki örtüsü %{g.vegetation}, yapılaşma %{g.built}, su %
        {g.water}. Tarım bitki örtüsüne dahildir. Bu oranlar park alanı veya
        geçirimsizlik ölçmez.
      </p>
    </details>
  );
}
function Season() {
  const [info, setInfo] = state<any>(null);
  useEffect(() => {
    let mounted = true;
    async function refresh() {
      try {
        const response = await api("municipality/season");
        if (mounted) setInfo(response);
      } catch {
        if (mounted) setInfo({ error: true });
      }
    }
    refresh();
    const timer = setInterval(refresh, 900000);
    return () => {
      mounted = false;
      clearInterval(timer);
    };
  }, []);
  if (!info) return <p>Mevsimlik model sorgulanıyor…</p>;
  if (info.error)
    return (
      <p role="alert">
        Mevsimlik tahmin alınamadı. Eksik değerler tamamlanmadı.
      </p>
    );
  return (
    <>
      <p>
        <a href="https://open-meteo.com/en/docs/seasonal-forecast-api">
          {info.source} ↗
        </a>{" "}
        · İstanbul için tek model hücresi (
        {info.cell.map((v) => v.toFixed(2)).join(", ")}). İlçe tahmini değildir.
      </p>
      <Grid
        rows={info.rows.map((r) => [
          new Date(r.date).toLocaleDateString("tr-TR", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          }),
          r.mm == null ? "Veri yok" : r.mm + " mm",
        ])}
      />
      <small>
        Aylık yağış · topluluk ortalaması · Alım {when(info.received)} TSİ
      </small>
    </>
  );
}
function App() {
  const [regions, R] = state<any[]>([]),
    [mode, M] = state(""),
    [admin, A] = state(false),
    [login, B] = state(false),
    [invest, I] = state(false),
    [data, D] = state<any>(),
    [error, E] = state(""),
    [selected, S] = state(19),
    [area, F] = state(""),
    [index, X] = state(0),
    [trip, T] = state(0),
    [query, Q] = state(""),
    [layer, Lay] = state("Yağış"),
    [filter, K] = state("Tümü"),
    [budget, U] = state("1000000"),
    [plan, P] = state<any>(),
    [sound, H] = state(false),
    [notice, N] = state(""),
    [geo, G] = state(""),
    [tick, Z] = state(0),
    [event, V] = state("Su baskını");
  const hybrid = mode === "hybrid",
    live = mode === "live" || hybrid,
    sim = mode === "sim" || hybrid;
  const [motion, setMotion] = state(
    () => !matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  function switchMode(next: string) {
    const paired = live && (next === "live" || next === "hybrid");
    D(null);
    M(next);
    P(null);
    Lay(next === "sim" || next === "hybrid" ? "Risk" : "Yağış");
    if (!paired) X(0);
  }
  const [custom, setCustom] = state<any[]>(null),
    [journey, travel] = state<any>(null),
    [auto, play] = state(false),
    [show, reveal] = state(false),
    [arrival, arrive] = state("");
  const units =
    admin && sim
      ? (custom ??
        data?.teams?.map((t, i) => ({
          ...t,
          id: "unit" + i,
          label: t.kind + " " + (i + 1),
        })) ??
        [])
      : [];
  function update(list) {
    setCustom(list);
    K("Tümü");
    Lay("Ekipler");
    arrive("");
  }
  function move(unit) {
    play(false);
    arrive("");
    K("Tümü");
    Lay("Ekipler");
    travel({ ...unit, to: selected });
    document.querySelector(".atlas")?.scrollIntoView({
      block: "center",
      behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
        ? "instant"
        : "smooth",
    });
  }
  function finish(u) {
    setCustom(
      units.map((t) =>
        t.id === u.id ? { ...t, base: u.to, state: "Görevde" } : t,
      ),
    );
    arrive(
      u.label + " · " + regions[u.to].name + " hedefine ulaştı (simülasyon)",
    );
    travel(null);
  }
  useEffect(() => {
    travel(null);
    play(false);
    arrive("");
    if (!admin) {
      setCustom(null);
      K("Tümü");
      H(false);
    }
  }, [mode, admin, invest]);
  useEffect(() => {
    if (!auto) return;
    const timer = setInterval(() => X((i) => (i + 1) % 72), 950);
    return () => clearInterval(timer);
  }, [auto]);

  const requestId = useRef(0);
  useEffect(() => {
    requestId.current++;
  }, [mode, admin]);
  function ring(msg: string) {
    N(msg);
    if (sound) {
      const c = new AudioContext(),
        osc = c.createOscillator(),
        gain = c.createGain();
      gain.gain.value = 0.08;
      osc.connect(gain).connect(c.destination);
      osc.start();
      osc.stop(c.currentTime + 0.2);
      osc.onended = () => c.close();
    }
  }
  useEffect(() => {
    api("health")
      .then((d) => M((prev) => prev || (d.offline ? "archive" : "live")))
      .catch(() => E("Sunucuya ulaşılamadı."));
    api("regions")
      .then(R)
      .catch((e) => E(e.message));
  }, []);
  useEffect(() => {
    if (!mode) return;
    let ok = true;
    D(null);
    E("");
    N("");
    const path =
      (admin ? "municipality/operations" : "weather") + "?mode=" + mode;
    api(path)
      .then((d) => {
        if (!ok) return;
        D(d);
        if (admin && mode === "live" && d.status === "Canlı")
          d.rows.forEach((r, i) => {
            const score = r.hours[0].score,
              key = "aeris:" + i;
            if (score != null && !r.error) {
              if (
                alarm(
                  Number(localStorage.getItem(key) ?? -1),
                  score,
                  true,
                  mode,
                )
              )
                ring(regions[i]?.name + " · Kritik geçiş");
              localStorage.setItem(key, String(score));
            }
          });
      })
      .catch((e) => {
        if (ok) {
          E(e.message);
          if (admin && e.message === "Belediye girişi gerekli.") {
            A(false);
            I(false);
            P(null);
            B(true);
          }
        }
      });
    const timer = live
      ? setTimeout(
          () => Z((t) => t + 1),
          Math.min(900000, 3600000 - (Date.now() % 3600000) + 1000),
        )
      : 0;
    return () => {
      ok = false;
      clearTimeout(timer);
    };
  }, [mode, admin, tick]);
  function select(i: number, a = "") {
    S(i);
    F(a);
    Q("");
    G("");
  }
  function locate() {
    G("Konum bekleniyor…");
    navigator.geolocation?.getCurrentPosition(
      ({ coords: c }) => {
        const dist = regions.map((r) =>
          L.latLng(c.latitude, c.longitude).distanceTo([r.lat, r.lon]),
        );
        select(dist.indexOf(Math.min(...dist)));
        G("En yakın örnek nokta · ilçe sınırı doğrulanmadı");
      },
      () => G("Konum alınamadı. Elle seçebilirsiniz."),
    );
  }
  const reg = regions[selected],
    row = data?.rows[selected],
    h = row?.hours[index];
  const teams = units
    .filter((t) => filter === "Tümü" || filter === t.kind)
    .map((t) =>
      journey?.id === t.id ? { ...t, state: "Hareket halinde" } : t,
    );
  const ranked =
    admin && data
      ? regions
          .map((r, i) => ({
            ...r,
            key: r.name,
            value: data.rows[i].hours[index].score,
          }))
          .filter((r) => r.value != null)
          .sort(
            (a, b) =>
              b.value - a.value ||
              b.pop - a.pop ||
              a.name.localeCompare(b.name, "tr"),
          )
      : [];
  const nearby = teams
    .map((t) => ({
      ...t,
      km:
        L.latLng(reg.lat, reg.lon).distanceTo([
          regions[t.base].lat,
          regions[t.base].lon,
        ]) / 1000,
    }))
    .sort((a, b) => a.km - b.km);
  const best =
    h?.level >= 2 &&
    h?.level < 5 &&
    nearby.find(
      (t) =>
        t.state === "Uygun" &&
        {
          "Su baskını": ["İSKİ", "İtfaiye", "AFAD", "Belediye iş makineleri"],
          Ulaşım: ["Trafik polisi"],
          Sağlık: ["Ambulans"],
        }[event].includes(t.kind),
    );
  const names = regions.flatMap((r, i) =>
    ["", ...r.areas].map((a) => ({
      i,
      a,
      text: a ? a + " · " + r.name : r.name,
    })),
  );
  const matches = names.filter((p) =>
    p.text.toLocaleLowerCase("tr").includes(query.toLocaleLowerCase("tr")),
  );
  const lessRain = row?.hours
    .map((a, j) => ({ ...a, j }))
    .filter(
      (a) =>
        a.rain != null &&
        h.rain != null &&
        a.rain < h.rain &&
        !row.error &&
        data.status !== "Eski veri",
    )
    .sort((a, b) => Math.abs(index - a.j) - Math.abs(index - b.j))
    .slice(0, 2);
  const days = row?.hours
    .map((v, i) => (i === 0 || day(v.t) !== day(row.hours[i - 1].t) ? i : -1))
    .filter((i) => i >= 0);
  const totals = {};
  plan?.rows.forEach(
    (p) => (totals[p.name] = (totals[p.name] || 0) + p.price / 100),
  );
  const modes = {
    live: "Canlı",
    hybrid: "Canlı + senaryo",
    archive: "Arşiv",
    sim: "Senaryo",
  };
  return (
    <div className={admin ? "dark" : ""}>
      <header>
        <div className="wrap flex items-center flex-wrap gap-3">
          <div className="brand">
            <svg
              width="37"
              height="36"
              viewBox="0 0 40 40"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              strokeLinecap="round"
            >
              <path d="M4 28L18 5Q20 2 22 6L36 30M3 35Q10 29 19 33T37 34M12 25Q16 22 22 25T31 25" />
            </svg>
            AERİS
          </div>
          <nav>
            <button
              className={!admin ? "on" : ""}
              onClick={() => {
                if (admin) {
                  api("logout", {}).catch(() => E("Çıkış doğrulanamadı."));
                  D(null);
                }
                A(false);
                I(false);
                Lay(sim ? "Risk" : "Yağış");
                P(null);
              }}
            >
              Halk için
            </button>
            <button
              className={admin ? "on" : ""}
              onClick={() => !admin && B(true)}
            >
              Yerel yönetimler için
            </button>
          </nav>
          <div className="ml-auto flex items-center gap-3">
            <small>
              Son alım {data?.received ? when(data.received) : "bilinmiyor"}
            </small>
            <select
              aria-label="Veri modu"
              disabled={!mode}
              value={mode}
              onChange={(e) => switchMode(e.target.value)}
            >
              {Object.entries(modes).map(([k, v]) => (
                <option key={k} value={k}>
                  ● {v}
                </option>
              ))}
            </select>
            {admin && (
              <button
                onClick={async () => {
                  try {
                    await api("logout", {});
                  } catch (e) {
                    E("Çıkış doğrulanamadı.");
                    return;
                  } finally {
                    if (admin) D(null);
                    A(false);
                    I(false);
                    P(null);
                    Lay(sim ? "Risk" : "Yağış");
                  }
                }}
              >
                Çıkış
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="wrap">
        {login && (
          <div className="overlay">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                try {
                  await api("login", {
                    password: new FormData(e.currentTarget).get("password"),
                  });
                  D(null);
                  E("");
                  reveal(false);
                  A(true);
                  B(false);
                } catch (err) {
                  E(err.message);
                }
              }}
            >
              <h2>Belediye girişi</h2>
              <p>
                {location.host} · Bu kurulumun ilk açılışında belirlenen
                parolayı kullanın.
              </p>
              <input
                required
                type={show ? "text" : "password"}
                autoComplete="current-password"
                autoFocus
                placeholder="Parola"
                name="password"
              />
              <button type="button" onClick={() => reveal(!show)}>
                {show ? "Gizle" : "Göster"}
              </button>
              <button className="primary">Giriş yap</button>
              <button
                type="button"
                onClick={() => {
                  reveal(false);
                  B(false);
                  E("");
                }}
              >
                Vazgeç
              </button>
              <p>{error}</p>
            </form>
          </div>
        )}
        <div className="heading flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1>
              {admin
                ? "Belediye karar merkezi"
                : "İstanbul yağış ve sel görünümü"}
            </h1>
            {!admin && (
              <p>
                Tahminden aksiyona: İklime dirençli şehirlerin karar merkezi.
              </p>
            )}
          </div>
          {admin && (
            <nav>
              {["Acil durum", "Mevsimsel risk ve yatırım"].map((v, i) => (
                <button
                  key={v}
                  className={+invest === i ? "on" : ""}
                  onClick={() => {
                    I(!!i);
                    Lay(
                      i && plan?.rows.length
                        ? "Yatırım"
                        : sim
                          ? "Risk"
                          : "Yağış",
                    );
                  }}
                >
                  {v}
                </button>
              ))}
            </nav>
          )}
        </div>
        {live && (
          <div className="live-tools">
            <div>
              <strong>
                {data?.status === "Eski veri"
                  ? "Eski tahmin"
                  : "Open-Meteo · Saatlik tahmin"}
              </strong>
              <p>
                {hybrid
                  ? "Yağış ve rüzgâr modelden. Risk, zemin, ekipler ve maliyetler simülasyon."
                  : "Canlı hava değerlerini koruyarak örnek sel ve müdahale senaryosunu inceleyebilirsin."}
              </p>
            </div>
            <button
              className={hybrid ? "on" : "primary"}
              aria-pressed={hybrid}
              onClick={() => switchMode(hybrid ? "live" : "hybrid")}
            >
              {hybrid ? "Yalnız canlı veriye dön" : "Canlı veriye senaryo ekle"}
            </button>
          </div>
        )}
        {sim && <div className="banner">{simText}</div>}
        {error && !login && (
          <section role="alert">
            {error} <button onClick={() => Z(tick + 1)}>Yeniden dene</button>
          </section>
        )}
        {!data && !error && <section>Veriler alınıyor…</section>}
        {row && reg && (
          <>
            {data.status === "Eski veri" && (
              <div className="banner">
                Eski veri · Son başarılı alım {when(data.received)} TSİ. Güncel
                değerlendirme yapılamıyor.
              </div>
            )}
            {admin && sim && !invest && (
              <>
                <Fleet
                  regions={regions}
                  selected={selected}
                  units={units}
                  update={update}
                  move={move}
                  trip={journey}
                />
                {arrival && (
                  <div className="banner" role="status">
                    {arrival}
                  </div>
                )}
              </>
            )}
            <div className="map-controls">
              <div>
                <strong>{when(h.t)} TSİ</strong>{" "}
                <small>
                  {mode === "sim"
                    ? "Örnek hava"
                    : data.status === "Eski veri"
                      ? "Eski veri"
                      : "Open-Meteo"}{" "}
                  · Oklar rüzgârın gidişini, halkalar yağışı gösterir.
                </small>
              </div>
              <div>
                <button
                  className={motion ? "on" : ""}
                  aria-pressed={motion}
                  disabled={data.status === "Eski veri"}
                  onClick={() => setMotion(!motion)}
                >
                  {motion ? "Akışı kapat" : "Akışı aç"}
                </button>
                {!invest && (
                  <button
                    className="on"
                    disabled={!!journey || data.status === "Eski veri"}
                    onClick={() => play(!auto)}
                  >
                    {auto ? "Ⅱ Durdur" : "▶ 72 saati oynat"}
                  </button>
                )}
              </div>
            </div>
            <div className="workspace">
              <section className="atlas">
                <MapView
                  {...{
                    motion,
                    journey,
                    finish,
                    regions,
                    selected,
                    select,
                    data,
                    index,
                    layer,
                    teams,
                    plan,
                    admin,
                  }}
                />
                <div className="search">
                  <div className="flex gap-1">
                    <input
                      aria-label="İlçe veya mahalle ara"
                      placeholder="⌕   İlçe veya mahalle ara"
                      value={query}
                      onChange={(e) => Q(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && matches[0])
                          select(matches[0].i, matches[0].a);
                        if (e.key === "Escape") Q("");
                      }}
                    />
                    <button title="Yaklaşık konumumu kullan" onClick={locate}>
                      ◎
                    </button>
                  </div>
                  {query && (
                    <div className="results">
                      {matches.map((p) => (
                        <button key={p.text} onClick={() => select(p.i, p.a)}>
                          {p.text}
                        </button>
                      ))}
                      {!matches.length && "Eşleşme yok"}
                    </div>
                  )}
                </div>
                <div className="legend">
                  {sim && <b>{simText}</b>}
                  <div>
                    {layer === "Risk"
                      ? levels.map((l, i) => (
                          <span key={l}>
                            <i style={{ background: colors[i] }} />
                            {l}
                          </span>
                        ))
                      : layer +
                        " · " +
                        {
                          Yağış: "mm",
                          Drenaj: "mm/sa · sentetik",
                          Birikim: "mm · sentetik",
                          Geçirimsizlik: "% · sentetik",
                          Rüzgâr: "derece",
                          Yoğunluk: "kişi/km²",
                          "Bitki örtüsü": "% · ESA 2021 · 500 m",
                          Yapılaşma: "% · ESA 2021 · 500 m",
                          "Akarsu mesafesi": "m · HydroRIVERS v1",
                          "Yüzey eğimi": "% · GLO-30",
                          Rakım: "m · GLO-30",
                          "Geçmiş olaylar": "◆ tarihsel örnek",
                          Ekipler: "kaynak sayısı",
                          Yatırım: "₺ seçilen paket",
                        }[layer]}
                  </div>
                </div>
              </section>
              <section className="info">
                <div className="flex items-center justify-between">
                  <strong className="eyebrow">
                    İSTANBUL / {data.status.toLocaleUpperCase("tr")}
                  </strong>
                  <select
                    aria-label="İlçe listesi"
                    value={selected}
                    onChange={(e) => select(+e.target.value)}
                  >
                    {regions.map((p, i) => (
                      <option key={i} value={i}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <h2>{area || reg.name}</h2>
                {area && <p>{reg.name} · İlçe düzeyi tahmin</p>}
                <small>{geo || when(h.t) + " TSİ"}</small>
                {reg.geo?.inside === false && (
                  <p role="note">
                    Örnek nokta 2021 sınırının dışında. İlçeyi temsil
                    etmeyebilir.
                  </p>
                )}
                <Geography reg={reg} />
                {invest ? (
                  <>
                    <h3>Üç aylık yağış</h3>
                    {live ? (
                      <Season />
                    ) : (
                      <>
                        <p>MGM · İstanbul geneli, 1950–2025 ortalaması</p>
                        <Grid
                          rows={[11, 0, 1].map((i) => [
                            ["Aralık", "Ocak", "Şubat"][[11, 0, 1].indexOf(i)],
                            data.climate[i].aylik_yagis_mm + " mm",
                          ])}
                        />
                      </>
                    )}
                    <label>
                      Bütçe (TL)
                      <input
                        inputMode="decimal"
                        maxLength={22}
                        value={budget}
                        onKeyDown={(e) => {
                          if (e.key === "Enter")
                            document.getElementById("plan-submit")?.click();
                        }}
                        onChange={(e) => {
                          requestId.current++;
                          U(e.target.value);
                          P(null);
                          Lay(sim ? "Risk" : "Yağış");
                        }}
                      />
                    </label>
                    <button
                      className="primary"
                      id="plan-submit"
                      disabled={cents(budget) == null}
                      onClick={async () => {
                        try {
                          E("");
                          const id = ++requestId.current;
                          const result = await api("municipality/plan", {
                            mode,
                            cents: cents(budget),
                          });
                          if (id === requestId.current) {
                            P(result);
                            if (result.rows.length) Lay("Yatırım");
                          }
                        } catch (e) {
                          E(e.message);
                        }
                      }}
                    >
                      {sim ? "Plan oluştur" : "Uygunluğu kontrol et"}
                    </button>
                    {cents(budget) == null && "Geçersiz tutar"}
                    {!sim && (
                      <button
                        onClick={() => {
                          D(null);
                          P(null);
                          M(live ? "hybrid" : "sim");
                          Lay("Risk");
                        }}
                      >
                        {live
                          ? "Canlı tahminle senaryoda planla"
                          : "Senaryoda planla"}
                      </button>
                    )}
                    {plan && (
                      <>
                        <p>
                          {plan.rows.length
                            ? plan.rows.length + " proje seçildi"
                            : !sim
                              ? plan.source
                              : plan.left === 0
                                ? "Bütçe sıfır."
                                : "En küçük paket 90.000 TL."}
                        </p>
                        <p>
                          Kullanılan {money(plan.spent)} · Kalan{" "}
                          {money(plan.left)}
                        </p>
                        {plan && (
                          <p>
                            {plan.rows.find((p) => p.place === reg.name)
                              ?.name || "Bu ilçede seçili paket yok."}
                          </p>
                        )}
                      </>
                    )}
                  </>
                ) : (
                  <>
                    <div
                      className="risk"
                      style={{ borderColor: colors[h.level] }}
                    >
                      <small>
                        {sim ? "SEL RİSKİ · SİMÜLASYON" : "SEL RİSKİ"}
                      </small>
                      <h3>
                        {levels[h.level]}{" "}
                        {admin && h.score != null && " · " + h.score + "/100"}
                      </h3>
                      <p>
                        {row.error ||
                          (hybrid && h.level === 5
                            ? "Yağış serisi eksik veya eski. Senaryo puanı üretilmedi."
                            : sim
                              ? admin
                                ? h.why?.join(" · ")
                                : "Yağış birikimi ve örnek arazi koşulları"
                              : "Yerel su birikimi ve geçirimsizlik doğrulanmadı.")}
                      </p>
                    </div>
                    {sim && row.physical && h.pond != null && (
                      <>
                        <Watershed
                          physical={row.physical}
                          color={colors[h.level]}
                          h={h}
                        />
                      </>
                    )}
                    <div className="flex justify-between gap-2">
                      {[
                        ["Yağış", "mm", h.rain],
                        ["Olasılık", "%", h.prob],
                        ["Rüzgâr", "km/sa", h.wind],
                      ].map(([n, u, v]) => (
                        <div key={n}>
                          <small>{n}</small>
                          <div>
                            <b>{v ?? "—"}</b> {u}
                          </div>
                        </div>
                      ))}
                    </div>
                    <p>
                      Seçilen saatte biten yağış · 3 saatte{" "}
                      <b>{h.rain3 ?? "—"} mm</b> · 72 saatte{" "}
                      <b>{h.rain72 ?? "—"} mm</b>
                    </p>
                    {live && (
                      <p>
                        Rüzgâr yönü {h.direction ?? "—"}° · Hamle{" "}
                        {h.gust ?? "—"} km/sa
                      </p>
                    )}
                    <details open={innerWidth > 700}>
                      <summary>
                        {admin ? "İlçe ayrıntıları" : "Yolculuk bilgisi"}
                      </summary>
                      {admin ? (
                        <p>
                          Yön {h.direction ?? "—"}° · {reg.density} kişi/km² ·{" "}
                          {reg.pop.toLocaleString("tr")} kişi (2025)
                        </p>
                      ) : (
                        <>
                          <div className="flex flex-wrap">
                            {["Yaya", "Özel araç", "Toplu taşıma", "Evde"].map(
                              (t, i) => (
                                <button
                                  key={t}
                                  className={trip === i ? "on" : ""}
                                  onClick={() => T(i)}
                                >
                                  {t}
                                </button>
                              ),
                            )}
                          </div>
                          <p>
                            {
                              [
                                "Hareketli sel suyuna yürüyerek girmeyin.",
                                "Sel suyundan araçla geçmeye çalışmayın.",
                                "Durağa yürürken hareketli sel suyuna girmeyin.",
                                "Bodrum katları için sel öncesi su yalıtımını değerlendirin.",
                              ][trip]
                            }{" "}
                            <a
                              href="https://canakkale.afad.gov.tr/sel"
                              target="_blank"
                            >
                              AFAD rehberi ↗
                            </a>
                          </p>
                          {mode !== "sim" &&
                            lessRain.map((a) => (
                              <button key={a.j} onClick={() => X(a.j)}>
                                Daha az yağış · {when(a.t)} · {a.rain} mm
                              </button>
                            ))}
                          {!hybrid &&
                            alternatives(row.hours, index).map((a) => (
                              <button key={a.j} onClick={() => X(a.j)}>
                                Daha düşük risk · {when(a.t)}
                              </button>
                            ))}
                        </>
                      )}
                    </details>
                  </>
                )}
              </section>
            </div>
            {admin && (
              <section className="flex flex-wrap items-center gap-2">
                <strong>Katmanlar</strong>
                {[
                  "Risk",
                  "Yağış",
                  "Rüzgâr",
                  "Yoğunluk",
                  "Bitki örtüsü",
                  "Yapılaşma",
                  "Akarsu mesafesi",
                  "Yüzey eğimi",
                  "Rakım",
                  "Yeşil alan",
                  ...(sim ? ["Drenaj", "Birikim", "Geçirimsizlik"] : []),
                  "Ekipler",
                  "Geçmiş olaylar",
                  "Yatırım",
                ].map((l) => (
                  <button
                    key={l}
                    disabled={
                      l === "Yeşil alan" ||
                      (l === "Ekipler" && !sim) ||
                      (l === "Yatırım" && !plan?.rows.length) ||
                      (l === "Rüzgâr" && h.direction == null)
                    }
                    title="Soluk katmanlarda veri yok"
                    className={layer === l ? "on" : ""}
                    onClick={() => Lay(l)}
                  >
                    {l}
                  </button>
                ))}
                <small>Soluk katmanlarda veri yok</small>
              </section>
            )}
            {invest ? (
              <>
                <section>
                  <h3>Yatırım seçenekleri</h3>
                  <p>
                    {sim
                      ? "Öncelik %50 duyarlılık, %25 maruziyet ve %25 ek faydadan oluşur. Paket büyüklüğü ve yerel faydayla ağırlıklandırılır. Bütçeye sığan en yüksek toplam örnek fayda için ilçede tek proje seçilir."
                      : "Saha uygunluğu ve maliyetler doğrulanmadı. Örnek bütçe hesabı için Senaryo modunu seçin."}
                  </p>
                  {plan && (
                    <>
                      <strong>{plan.source}</strong>
                      {!plan.rows.length ? (
                        " · Uygun veya bütçeye sığan paket yok"
                      ) : (
                        <>
                          <Grid
                            rows={[
                              [
                                "İlçe",
                                "Yatırım",
                                "Miktar",
                                "Birim TL",
                                "Tutar",
                                "Gerekçe",
                                "Kanıt",
                                "Fiyat tarihi",
                              ],
                              ...plan.rows.map((p) => [
                                p.place,
                                p.name,
                                p.size + " " + p.unit,
                                p.cost,
                                money(p.price),
                                p.why,
                                p.evidence,
                                p.date,
                              ]),
                            ]}
                          />
                          <a
                            download="aeris.json"
                            href={
                              "data:application/json;charset=utf-8," +
                              encodeURIComponent(JSON.stringify(plan))
                            }
                          >
                            Planı indir
                          </a>
                        </>
                      )}
                    </>
                  )}
                </section>
                <Ranking
                  rows={Object.entries(totals).map(([key, value]) => ({
                    key,
                    value,
                  }))}
                  title={"Türlere göre dağılım · TL " + (sim ? simText : "")}
                />
              </>
            ) : (
              <>
                <section>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h3>72 saatlik görünüm</h3>
                    <nav>
                      {days.map((i) => (
                        <button
                          key={i}
                          className={
                            day(h.t) === day(row.hours[i].t) ? "on" : ""
                          }
                          onClick={() => X(i)}
                        >
                          {day(row.hours[i].t).slice(0, 5)}
                        </button>
                      ))}
                    </nav>
                    <div>
                      <button
                        disabled={!index}
                        onClick={() => X(index - 1)}
                        aria-label="Önceki saat"
                      >
                        ←
                      </button>{" "}
                      <b>{hour(h.t)} TSİ</b>{" "}
                      <button
                        disabled={index === 71}
                        onClick={() => X(index + 1)}
                        aria-label="Sonraki saat"
                      >
                        →
                      </button>
                    </div>
                  </div>
                  <input
                    aria-label="Saat"
                    type="range"
                    min="0"
                    max="71"
                    value={index}
                    onChange={(e) => X(+e.target.value)}
                  />
                  {sim && (
                    <small>
                      {hybrid ? "Yağış · Open-Meteo / Sel riski · " : ""}
                      {simText}
                    </small>
                  )}
                  <div className="plots">
                    {[false, true].map((r) => (
                      <Plot
                        key={+r}
                        hours={row.hours}
                        index={index}
                        admin={admin}
                        pick={X}
                        risk={r}
                      />
                    ))}
                  </div>
                  <details>
                    <summary>Saatlik veri tablosu</summary>
                    <Grid
                      rows={[
                        [
                          "TSİ",
                          "mm",
                          "Risk",
                          "Yağış olasılığı %",
                          "km/sa",
                          "Yön °",
                          "Hamle km/sa",
                          "3 saat mm",
                          "72 saat mm",
                        ],
                        ...row.hours.map((v) => [
                          when(v.t),
                          v.rain,
                          admin ? v.score : levels[v.level],
                          v.prob,
                          v.wind,
                          v.direction,
                          v.gust,
                          v.rain3,
                          v.rain72,
                        ]),
                      ]}
                    />
                  </details>
                </section>
                {admin && (
                  <div className="workspace">
                    <section>
                      <h3>Müdahale kaynakları</h3>
                      {sim ? (
                        <>
                          <p>{simText}</p>
                          <select
                            aria-label="Kaynak"
                            value={filter}
                            onChange={(e) => K(e.target.value)}
                          >
                            {Array.from(
                              new Set<string>([
                                "Tümü",
                                ...data.teams.map((t) => t.kind),
                              ]),
                            ).map((t) => (
                              <option key={t}>{t}</option>
                            ))}
                          </select>
                          <select
                            aria-label="Olay"
                            onChange={(e) => V(e.target.value)}
                          >
                            {["Su baskını", "Ulaşım", "Sağlık"].map((v) => (
                              <option key={v}>{v}</option>
                            ))}
                          </select>
                          <p>
                            {best
                              ? levels[h.level] +
                                " risk · " +
                                event +
                                " için en yakın uygun ekip " +
                                best.kind +
                                " · " +
                                best.km.toFixed(1) +
                                " km kuş uçuşu. Sevk yapılmaz."
                              : h.level < 2
                                ? "Düşük göstergede ekip önerilmedi."
                                : "Uygun eşleşme yok."}
                          </p>
                          <Grid
                            rows={nearby.map((t) => [
                              t.label,
                              t.mobile ? "Hareketli" : "Sabit istasyon",
                              regions[t.base].name,
                              t.state,
                              t.km.toFixed(1) + " km",
                            ])}
                          />
                          <label>
                            <input
                              type="checkbox"
                              checked={sound}
                              onChange={(e) => H(e.target.checked)}
                            />{" "}
                            Ses
                          </label>
                          <button
                            onClick={() => ring("Test alarmı · " + simText)}
                          >
                            Alarmı test et
                          </button>
                        </>
                      ) : (
                        <p>Doğrulanmış ekip verisi yok.</p>
                      )}
                      <p role="status">{notice}</p>
                      <h3>Geçmiş olay seçkisi</h3>
                      {data.events
                        .filter((e) => e.ilce === reg.name)
                        .map((e) => (
                          <a key={e.tarih} href={e.kaynak_url}>
                            {e.tarih} · {e.etki} ↗{" "}
                          </a>
                        ))}
                      <small>Seçkiden sıklık çıkarılamaz.</small>
                    </section>
                    <Ranking
                      rows={ranked}
                      title={"İlçe önceliği · 0–100 " + (sim ? simText : "")}
                    />
                  </div>
                )}
              </>
            )}
            <section>
              <strong>
                {mode === "sim" ? (
                  data.source
                ) : (
                  <a href="https://open-meteo.com/en/docs">{data.source} ↗</a>
                )}{" "}
                · {data.status}
              </strong>{" "}
              · Referans {when(data.ref)} TSİ · {data.scope}
              {row.cell && (
                <p>
                  Model hücresi · {row.cell.map((v) => v.toFixed(4)).join(", ")}{" "}
                  · Boş alanlar bilinmiyor.
                </p>
              )}
              <p>
                {mode === "sim"
                  ? "Sabit örnek girdiler"
                  : "Model çıktısı · MGM istasyon ölçümü değildir"}{" "}
                · {reg.lat}° K, {reg.lon}° D ·{" "}
                {row.error
                  ? "Geçersiz nokta"
                  : sim
                    ? "Fiziksel girdiler sentetik"
                    : "Yerel fiziksel veri yetersiz"}
              </p>
              <p>
                Geçmiş / gelecek 72 saat {row.past ?? "—"} / {row.future ?? "—"}{" "}
                mm · Model verisi{" "}
                {row.same.length ? " · Ortak hücre " + row.same.join(", ") : ""}
              </p>
              <p>
                Deneysel karar desteği. Güvenli saat garantisi vermez.{" "}
                <a href="https://www.mgm.gov.tr/uyarilar/uyari-liste.aspx">
                  MGM resmî uyarıları ↗
                </a>
              </p>
            </section>
          </>
        )}
        <footer>AERİS · Afet Erken Risk ve İklim Sistemi</footer>
      </main>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
