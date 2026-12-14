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
