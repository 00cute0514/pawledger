import { expect, test } from "vitest";
import { care, profiles, score } from "../src/model";
import { simulate, record, pool, type Entry } from "../src/ledger";
import { analyze } from "../src/photo";
import { inputs, expected } from "../src/ml/parity.json";
import report from "../src/ml/report.json";
test("Python LightGBM and sigmoid equal TypeScript for profiles and edits", () => {
  const actual = [
    {},
    { Vaccinated: "Yes" },
    { Sterilized: "Yes" },
    { PhotoAmt: 5 },
    { Fee: 0 },
  ].flatMap((edit) => inputs.map((p) => score({ ...p, ...edit })));
  expect(actual.length).toBe(1300);
  expect(expected.length).toBe(actual.length);
  const max = Math.max(...actual.map((p, i) => Math.abs(p - expected[i])));
  console.log("1300 predictions, max absolute difference", max);
  expect(max).toBeLessThan(1e-6);
});
test("partial final match and closed task", () => {
  const log: Entry[] = [];
  for (let i = 0; i < 3; i++)
    log.push(record(log, "A", profiles[0], 0, { at: i * 10000, amount: 15 }));
  expect(log.map((e) => [e.paid, e.match, e.funded])).toEqual([
    [15, 15, 30],
    [15, 0, 45],
    [0, 0, 45],
  ]);
  expect(log[2].reason).toBe("Closed task");
  expect(log[1].delta).toBeCloseTo(
    score(care[0].change(profiles[0])) - score(profiles[0]),
    10,
  );
});
test("pool cannot overdraw across cases", () => {
  const log: Entry[] = [];
  for (let i = 0; i < 40; i++)
    log.push(
      record(log, String(i), profiles[0], 1, { at: i * 11000, amount: 30 }),
    );
  expect(log.reduce((s, e) => s + e.match, 0)).toBe(pool);
  expect(log.at(-1)?.match).toBe(0);
});
test("lower risk has no match and overpayment clips", () => {
  const e = record([], "B", profiles[3], 0, { at: 1, amount: 65 });
  expect([e.paid, e.match]).toEqual([45, 0]);
});
test("unavailable tasks and invalid amount cannot settle", () => {
  expect(
    record([], "B", { ...profiles[0], PhotoAmt: 10 }, 0, { at: 0, amount: 15 })
      .paid,
  ).toBe(0);
  expect(record([], "B", profiles[0], 0, { at: 0, amount: -15 }).paid).toBe(0);
});
test("rapid live attempts produce blocked ledger entries", () => {
  const log: Entry[] = [];
  for (let i = 0; i < 4; i++)
    log.push(
      record(log, String(i), profiles[0], 1, { at: i * 250, amount: 15 }),
    );
  expect(log[3].risk).toBe(100);
  expect(log[3].paid + log[3].match).toBe(0);
});
test("isolated traffic classes", () => {
  expect(
    [0, 1, 2, 3].map((i) => simulate(i).filter((e) => e.blocked).length),
  ).toEqual([0, 21, 22, 21]);
});
test("flat black pixels fail focus and exposure", () => {
  const metrics = analyze(new Uint8ClampedArray(400), 10, 10, 10);
  expect(metrics[0].value).toBe(0);
  expect(metrics[1].value).toBe(0);
  expect(metrics.every((x) => Number.isFinite(x.value))).toBe(true);
});
test("cost assumptions reconcile", () => {
  for (const r of report.economics)
    expect(r.net).toBe(r.gross - r.fees - r.cloud);
});
