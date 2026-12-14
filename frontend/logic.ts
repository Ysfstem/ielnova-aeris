export function alarm(
  previous: number,
  current: number,
  fresh: boolean,
  mode: string,
) {
  return (
    mode === "live" && fresh && previous >= 0 && previous < 80 && current >= 80
  );
}
export function cents(s: string) {
  s = s.trim();
  if (/^[1-9]\d{0,2}(?:\.\d{3})+(?:,\d{1,2})?$/.test(s))
    s = s.replaceAll(".", "");
  if (!/^\d+([.,]\d{1,2})?$/.test(s)) return null;
  const [n, d = ""] = s.split(/[.,]/);
  const v = Number(n) * 100 + Number(d.padEnd(2, "0"));
  return v <= 1e14 ? v : null;
}
export function alternatives(hours: any[], i: number) {
  return hours
    .map((h, j) => ({ ...h, j }))
    .filter(
      (h) => hours[i].level < 5 && h.level < hours[i].level && h.rain != null,
    )
    .sort((a, b) => Math.abs(a.j - i) - Math.abs(b.j - i))
    .slice(0, 3);
}

// Meteorolojik yön rüzgârın geldiği yönü gösterir. Ekranda Y aşağı artar.
export function flowVector(speed: number | null, direction: number | null) {
  if (
    speed == null ||
    direction == null ||
    !Number.isFinite(speed) ||
    !Number.isFinite(direction) ||
    speed <= 0 ||
    direction < 0 ||
    direction > 360
  )
    return null;
  const angle = (direction * Math.PI) / 180;
  return {
    x: -Math.sin(angle),
    y: Math.cos(angle),
    pace: Math.min(64, 6 + speed * 1.25),
  };
}
