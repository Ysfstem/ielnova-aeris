import { useEffect } from "react";
import type { RefObject } from "react";
import L from "leaflet";
import { flowVector } from "./logic.ts";

type Reading = {
  rain: number | null;
  wind: number | null;
  direction: number | null;
};
type Location = { lat: number; lon: number };
type Forecast = { hours: Reading[]; error?: string };

export function useWeatherMotion(
  map: RefObject<L.Map>,
  regions: Location[],
  rows: Forecast[],
  index: number,
  enabled: boolean,
  dark: boolean,
) {
  useEffect(() => {
    if (!enabled) return;
    const m = map.current;
    const canvas = document.createElement("canvas");
    canvas.className = "weather-motion";
    canvas.setAttribute("aria-hidden", "true");
    const c = canvas.getContext("2d");
    if (!c) return;
    m.getContainer().append(canvas);
    const points = regions.flatMap(({ lat, lon }, i) => {
      const row = rows[i],
        h = row?.hours[index];
      if (!h || row.error) return [];
      const flow = flowVector(h.wind, h.direction);
      const rain = h.rain != null && h.rain > 0 ? h.rain : 0;
      return flow || rain ? [{ lat, lon, flow, rain, seed: i * 0.618 }] : [];
    });
    let width = 0,
      height = 0,
      id = 0,
      last = -Infinity;
    function size() {
      const s = m.getSize(),
        dpr = Math.min(2, window.devicePixelRatio || 1);
      width = s.x;
      height = s.y;
      canvas.width = width * dpr;
      canvas.height = height * dpr;
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    size();
    m.on("resize", size);
    function paint(now: number) {
      id = requestAnimationFrame(paint);
      if (now - last < 32) return;
      last = now;
      const seconds = now / 1000;
      c.clearRect(0, 0, width, height);
      c.lineCap = "round";
      for (const p of points) {
        const { x, y } = m.latLngToContainerPoint([p.lat, p.lon]);
        if (x < -70 || y < -70 || x > width + 70 || y > height + 70) continue;
        c.save();
        c.translate(x, y);
        if (p.rain) {
          const strength = Math.min(1, Math.sqrt(p.rain / 10));
          c.strokeStyle = dark ? "#6ddcff" : "#086fbe";
          c.lineWidth = 1.5 + strength;
          for (let n = 0; n < 2; n++) {
            const t = (seconds * (0.4 + strength * 0.3) + p.seed + n * 0.5) % 1;
            c.globalAlpha = (1 - t) * 0.72;
            c.beginPath();
            c.arc(0, 0, 15 + (20 + strength * 30) * t, 0, 2 * Math.PI);
            c.stroke();
          }
        }
        if (p.flow) {
          c.rotate(Math.atan2(p.flow.y, p.flow.x));
          c.strokeStyle = dark ? "#a8ffff" : "#006d76";
          for (let n = 0; n < 3; n++) {
            const t = ((seconds * p.flow.pace) / 86 + p.seed + n * 0.37) % 1;
            const u = 86 * t - 43,
              v = [-23, 22, -29][n];
            c.lineWidth = n === 0 ? 1.9 : 1.3;
            c.globalAlpha = Math.sin(Math.PI * t) * 0.8;
            c.beginPath();
            c.moveTo(u - 14, v);
            c.lineTo(u, v);
            if (n === 0) {
              c.lineTo(u - 4, v - 3);
              c.moveTo(u, v);
              c.lineTo(u - 4, v + 3);
            }
            c.stroke();
          }
        }
        c.restore();
      }
    }
    if (points.length) id = requestAnimationFrame(paint);
    return () => {
      cancelAnimationFrame(id);
      m.off("resize", size);
      canvas.remove();
    };
  }, [map, regions, rows, index, enabled, dark]);
}
