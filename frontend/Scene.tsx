import { useEffect, useState } from "react";
import L from "leaflet";

export function Watershed({ h, physical: p, color }: any) {
  const water = Math.min(27, Math.sqrt(h.pond) * 4);
  return (
    <div className="watershed">
      <svg
        viewBox="0 0 360 116"
        aria-label="Örnek yağış, yüzey birikimi ve drenaj kesiti"
        role="img"
      >
        <defs>
          <linearGradient id="sky" x2="0" y2="1">
            <stop stopColor="#0c2b49" />
            <stop offset="1" stopColor="#467e94" />
          </linearGradient>
        </defs>
        <rect width="360" height="116" fill="url(#sky)" />
        {Array.from({ length: 21 }, (_, i) => (
          <g key={i} transform={`translate(${i * 18} ${22 + ((i * 31) % 35)})`}>
            <rect width="16" height="68" rx="1" fill="#244966" />
            {[4, 12, 20, 28].map((j) => (
              <path
                key={j}
                d={`M3 ${j}h3m3 0h3`}
                stroke={(j + i) % 3 ? "#608198" : "#ffdb96"}
                strokeWidth="3"
              />
            ))}
          </g>
        ))}
        <path
          d="M0 64H93L133 86H245L292 64H360V116H0Z"
          fill="#192f40"
          stroke="#89aaae"
          strokeWidth="3"
        />
        <path
          d="M6 62V33H59V62 M64 62V18H87V62 M302 62V31H349V62"
          fill="#142e44"
        />
        {[13, 23, 33, 43, 70, 78, 311, 321, 331].map((x) => (
          <path
            key={x}
            d={`M${x} 40v5m0 5v5`}
            stroke="#ffe5a1"
            strokeWidth="4"
          />
        ))}
        <path
          d="M183 89V104H360"
          stroke="#4c7486"
          strokeWidth="12"
          fill="none"
        />
        <path
          className={h.rain || h.pond ? "flow" : ""}
          d="M183 88V104H360"
          stroke="#4dd8f3"
          strokeWidth="4"
          strokeDasharray="9 7"
          fill="none"
        />
        <path
          style={{
            transition: "transform .6s",
            transformOrigin: "180px 86px",
            transform: "scaleY(" + water / 24 + ")",
          }}
          d="M93 63Q115 59 151 63T218 63T289 63L245 86H133Z"
          fill="#31bde6"
          opacity=".85"
        />
        <path
          d="M163 86h40"
          stroke="#ccdbe6"
          strokeDasharray="4 2"
          strokeWidth="4"
        />
        {h.rain > 0 &&
          Array.from(
            { length: Math.min(90, Math.ceil(h.rain * 7)) },
            (_, i) => (
              <path
                key={i}
                className="droplet"
                d={`M${(i * 83) % 370} -12l-3 9`}
                stroke="#a1defa"
                strokeWidth="1.5"
                style={{
                  animationDelay: -i * 0.113 + "s",
                  animationDuration: 0.48 + (i % 7) * 0.06 + "s",
                }}
              />
            ),
          )}
        <rect width="360" height="3" fill={color} />
      </svg>
      <div className="metrics">
        {[
          ["Drenaj", p.drain + " mm/sa"],
          ["Birikim", h.pond + " mm"],
          ["Geçirimsiz", "%" + Math.round(p.sealed * 100)],
        ].map(([k, v]) => (
          <div key={k}>
            <small>{k}</small>
            <strong>{v}</strong>
          </div>
        ))}
      </div>
      <small>
        Sentetik kesit · Kalibre edilmedi. Birikim, eşdeğer su miktarıdır.
      </small>
    </div>
  );
}

export function Fleet({ regions, selected, units, update, move, trip }: any) {
  const [kind, setKind] = useState("İtfaiye"),
    [label, setLabel] = useState(""),
    [id, setId] = useState(""),
    [start, setStart] = useState("random");
  const active =
    units.find((u) => u.id === id) ||
    units.find((u) => u.mobile && u.state === "Uygun");
  const blocked = !!trip;
  function add() {
    const base =
      start === "random" ? randomBase(regions.length, selected) : Number(start);
    const uid = crypto.randomUUID();
    const unit = {
      kind,
      id: uid,
      label: label.trim() || kind + " " + (units.length + 1),
      base,
      state: "Uygun",
      mobile: true,
    };
    update([...units, unit]);
    setId(uid);
    setLabel("");
  }
  return (
    <section className="fleet">
      <div>
        <h3>Ekip simülasyonu</h3>
        <small>Yalnız bu oturumda · Gerçek sevk veya rota yok</small>
      </div>
      <div className="tools">
        <input
          aria-label="Ekip kodu"
          placeholder="Ekip kodu"
          maxLength={24}
          value={label}
          onChange={(e) => setLabel(e.target.value)}
        />
        <select
          aria-label="Ekip türü"
          value={kind}
          onChange={(e) => setKind(e.target.value)}
        >
          {Array.from(new Set<string>(units.map((u) => u.kind))).map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
        <select
          aria-label="Başlangıç"
          value={start}
          onChange={(e) => setStart(e.target.value)}
        >
          <option value="random">Rastgele konum</option>
          {regions.map((r, i) => (
            <option value={i} key={i}>
              {r.name}
            </option>
          ))}
        </select>
        <button disabled={blocked} onClick={add}>
          + Ekip ekle
        </button>
      </div>
      <div className="tools">
        <select
          aria-label="Hareketli ekip"
          value={active?.id || ""}
          disabled={blocked}
          onChange={(e) => setId(e.target.value)}
        >
          {units
            .filter((u) => u.mobile)
            .map((u) => (
              <option key={u.id} value={u.id}>
                {u.label} · {regions[u.base].name}
              </option>
            ))}
        </select>
        {active && (
          <select
            aria-label="Ekip durumu"
            value={active.state}
            disabled={blocked}
            onChange={(e) =>
              update(
                units.map((u) =>
                  u === active ? { ...u, state: e.target.value } : u,
                ),
              )
            }
          >
            {["Uygun", "Görevde", "Hizmet dışı"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        )}
        <b>→ {regions[selected].name}</b>
        <button
          className="primary"
          disabled={
            blocked ||
            !active ||
            active.state !== "Uygun" ||
            active.base === selected
          }
          onClick={() => move(active)}
        >
          {blocked ? "Hareket ediyor…" : "Hareketi başlat"}
        </button>
      </div>
      <small>
        {blocked
          ? trip.label + " → " + regions[trip.to].name
          : active?.base === selected
            ? "Başka bir hedef seçin."
            : "Haritada hedef ilçeyi seçin. Yalnız uygun ekipler hareket eder."}
      </small>
    </section>
  );
}
function randomBase(n: number, target: number) {
  const i = Math.floor(Math.random() * (n - 1));
  return i >= target ? i + 1 : i;
}
export function useJourney(map: any, trip: any, regions: any, finish: any) {
  useEffect(() => {
    if (!trip) return;
    const m = map.current,
      g = L.layerGroup().addTo(m);
    const a = regions[trip.base],
      b = regions[trip.to];
    const path = Array.from({ length: 101 }, (_, i) => {
      const t = i / 100;
      return L.latLng(
        a.lat +
          (b.lat - a.lat) * t +
          0.15 * Math.abs(a.lon - b.lon) * Math.sin(Math.PI * t),
        a.lon + (b.lon - a.lon) * t,
      );
    });
    m.fitBounds(L.latLngBounds(path), {
      paddingTopLeft: [45, 92],
      paddingBottomRight: [45, 110],
      maxZoom: 12,
      animate: false,
    });
    L.polyline(path, {
      color: "#87efff",
      weight: 3,
      dashArray: "6 8",
      className: "routeLine",
    }).addTo(g);
    const trail = L.polyline([], { color: "#08c6ad", weight: 5 }).addTo(g);
    const icon = L.divIcon({
      className: "vehicle",
      iconSize: [42, 42],
      html: '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="18" fill="#102838" stroke="#50eed3" stroke-width="2"/><path d="M7 14H23V17H28L33 22V27H7Z" fill="white"/><path d="M10 21H20" stroke="#008c83" stroke-width="3"/><circle cx="13" cy="27" r="3" fill="#46869b"/><circle cx="27" cy="27" r="3" fill="#46869b"/><rect class="beacon" x="16" y="9" width="8" height="4" rx="2" fill="#ff8654"/></svg>',
    });
    const marker = L.marker(path[0], {
      icon,
      zIndexOffset: 4000,
      interactive: false,
    }).addTo(g);
    const start = performance.now(),
      duration = matchMedia("(prefers-reduced-motion: reduce)").matches
        ? 1
        : 5200;
    let animation: number;
    function frame(now: number) {
      const t = Math.max(0, Math.min(1, (now - start) / duration)),
        pos = (1 - Math.cos(t * Math.PI)) * 50,
        i = Math.min(99, Math.floor(pos)),
        s = pos - i;
      const p = L.latLng(
        path[i].lat * (1 - s) + path[i + 1].lat * s,
        path[i].lng * (1 - s) + path[i + 1].lng * s,
      );
      marker.setLatLng(p);
      trail.setLatLngs([...path.slice(0, i + 1), p]);
      if (t < 1) animation = requestAnimationFrame(frame);
      else finish(trip);
    }
    animation = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(animation);
      g.remove();
    };
  }, [trip, regions]);
}
