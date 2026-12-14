import test from "node:test";
import assert from "node:assert/strict";
import { alarm, cents, alternatives } from "../frontend/logic.ts";
test("Kritik geçiş tekrarlanmaz", () => {
  assert.ok(alarm(79, 80, true, "live"));
  assert.ok(
    !alarm(80, 90, true, "live") &&
      !alarm(30, 90, false, "live") &&
      !alarm(79, 80, true, "archive") &&
      !alarm(79, 80, true, "sim"),
  );
});
test("Kuruş", () =>
  assert.deepEqual(["0", "1,01", "3.45", "x", "-1", "0.001"].map(cents), [
    0,
    101,
    345,
    null,
    null,
    null,
  ]));
test("Daha düşük ve tam saat", () =>
  assert.deepEqual(
    alternatives(
      [
        { level: 2, rain: 4 },
        { level: 0, rain: null },
        { level: 1, rain: 1 },
        { level: 2, rain: 2 },
      ],
      0,
    ).map((h) => h.j),
    [2],
  ));
test("Türkçe bütçe biçimleri", () =>
  assert.deepEqual(
    ["1.000.000", "150.000,45", "12.34.56", "1,2,3"].map(cents),
    [100000000, 15000045, null, null],
  ));
import { flowVector } from "../frontend/logic.ts";
test("Rüzgâr kuzeyden güneye ve batıdan doğuya akar", () => {
  assert.equal(flowVector(5, 0)?.y, 1);
  assert.equal(flowVector(5, 270)?.x, 1);
  assert.equal(flowVector(5, 90)?.x, -1);
  assert.equal(flowVector(5, 180)?.y, -1);
});
test("Eksik veya durgun rüzgâr canlandırılmaz", () => {
  for (const v of [null, 0, -1, NaN]) assert.equal(flowVector(v, 90), null);
  assert.equal(flowVector(10, null), null);
  assert.equal(flowVector(10, 361), null);
});
