import { createHash } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import {
  care,
  formatBreed,
  isEligible,
  marginThreshold,
  profiles,
  rawScore,
  score,
  speciesMismatch,
  type Profile,
} from "../src/model";
import {
  evaluateDecision,
  findTaskReceiptIndex,
  inspect,
  pool,
  quote,
  record,
  simulate,
  type Entry,
} from "../src/ledger";
import { analyze, validatePhotoPixels } from "../src/photo";
import { inputs, expected, boundary } from "../src/ml/parity.json";
import report from "../src/ml/report.json";

function parseCsv(csvUrl: URL): Profile[] {
  const lines = readFileSync(csvUrl, "utf8").trim().split(/\r?\n/);
  const headers = lines[0].split(",");
  const numCols = new Set(["Age", "Fee", "PhotoAmt"]);
  return lines.slice(1).map((line: string) => {
    const cells = line.split(",");
    const row: Record<string, string | number> = {};
    headers.forEach((h: string, i: number) => {
      if (h === "Adopted") return;
      row[h] = numCols.has(h) ? Number(cells[i]) : cells[i];
    });
    return row as Profile;
  });
}

test("Python LightGBM and sigmoid equal TypeScript for 1,300 profiles and edits", () => {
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

test("Row 4982 (zero-based 4981) boundary tie and neighbors match Python bit-for-bit", () => {
  expect(boundary.rows[1]).toBe(4981);
  boundary.inputs.forEach((profile, i) => {
    const margin = rawScore(profile);
    const eligible = isEligible(profile);
    expect(margin).toBe(boundary.margins[i]);
    expect(eligible).toBe(boundary.eligible[i]);
    const q = quote([], `B-${boundary.rows[i]}`, profile, 0, 15);
    expect(q.eligible).toBe(boundary.eligible[i]);
    expect(q.match).toBe(boundary.eligible[i] ? 15 : 0);
  });
  expect(boundary.margins[0]).toBeLessThan(marginThreshold);
  expect(boundary.margins[1]).toBe(marginThreshold);
  expect(boundary.margins[2]).toBeGreaterThan(marginThreshold);
});

test("All 11,537 cohort rows match Python eligibility and match quotes identically", () => {
  const csvCandidates = [
    new URL("../../data/petfinder_gcp_public.csv", import.meta.url),
    new URL("../data/petfinder_gcp_public.csv", import.meta.url),
  ];
  const csvPath = csvCandidates.find((p) => existsSync(p));
  expect(csvPath).toBeTruthy();
  const rows = parseCsv(csvPath!);
  expect(rows.length).toBe(boundary.cohortTotal);

  let eligibleCount = 0;
  let bits = "";
  for (let i = 0; i < rows.length; i++) {
    const p = rows[i];
    const elig = isEligible(p);
    if (elig) eligibleCount++;
    bits += elig ? "1" : "0";
    // Check quote consistency on row 4981 and sampled rows
    if (i === 4981 || i % 500 === 0) {
      const q = quote([], `R-${i}`, p, 0, 15);
      expect(q.eligible).toBe(elig);
      expect(q.match).toBe(elig ? Math.min(15, Math.max(0, 45 - 15)) : 0);
    }
  }
  expect(eligibleCount).toBe(boundary.eligibleCount);
  const digest = createHash("sha256").update(bits, "ascii").digest("hex");
  expect(digest).toBe(boundary.eligibleBitsSha256);

  // Explicitly verify row 4981 (4982nd 1-based) gets RM 15 + RM 15 on Photo session
  const row4981 = rows[4981];
  expect(row4981.Type).toBe("Dog");
  expect(row4981.Breed1).toBe("Mixed Breed");
  expect(row4981.Age).toBe(3);
  expect(row4981.Fee).toBe(50);
  expect(row4981.PhotoAmt).toBe(1);
  const q4981 = quote([], "Record 04982", row4981, 0, 15);
  expect(q4981.eligible).toBe(true);
  expect([q4981.paid, q4981.match]).toEqual([15, 15]);
});

test("Guard and Ledger share the exact approval decision across all 4 traffic patterns", () => {
  const counts = [0, 1, 2, 3].map((pattern) => {
    const sim = simulate(pattern);
    const ledgerLog: Entry[] = [];
    for (let i = 0; i < sim.length; i++) {
      const ev = sim[i];
      const entry = record(ledgerLog, `Case-${i}`, profiles[0], 1, {
        at: ev.at,
        amount: ev.amount,
      });
      ledgerLog.push(entry);
      expect(entry.risk).toBe(ev.risk);
      expect(entry.validAmount).toBe(ev.validAmount);
      expect(entry.allowed).toBe(ev.allowed);
      expect(entry.reason).toBe(ev.reason);
      if (!ev.allowed) {
        expect(entry.paid).toBe(0);
        expect(entry.match).toBe(0);
      } else {
        expect(entry.paid).toBe(ev.amount);
      }
    }
    return {
      blocked: sim.filter((e) => e.blocked).length,
      riskFlagged: sim.filter((e) => e.riskBlocked).length,
      invalidAmount: sim.filter((e) => !e.validAmount).length,
    };
  });

  expect(counts).toEqual([
    { blocked: 0, riskFlagged: 0, invalidAmount: 0 },
    { blocked: 21, riskFlagged: 21, invalidAmount: 0 },
    { blocked: 24, riskFlagged: 22, invalidAmount: 24 },
    { blocked: 21, riskFlagged: 21, invalidAmount: 0 },
  ]);

  // Verify pure risk inspect vs evaluateDecision separation on RM 1 first attempt
  const firstMicro = { at: 0, amount: 1 };
  expect(inspect([], firstMicro)).toMatchObject({ risk: 0, blocked: false });
  expect(evaluateDecision([], firstMicro)).toMatchObject({
    risk: 0,
    riskBlocked: false,
    validAmount: false,
    allowed: false,
    reason: "Invalid amount",
  });
});

test("partial final match, closed task and task receipt lookup with trailing blocks", () => {
  const log: Entry[] = [];
  // Two photo contributions finish Photo session (#1 and #2)
  log.push(record(log, "A", profiles[0], 0, { at: 0, amount: 15 }));
  log.push(record(log, "A", profiles[0], 0, { at: 10000, amount: 15 }));
  // Closed task rejection (#3)
  log.push(record(log, "A", profiles[0], 0, { at: 20000, amount: 15 }));
  // Later vaccination + rapid blocked sterilization (#4..#7)
  log.push(record(log, "A", profiles[0], 1, { at: 30000, amount: 15 }));
  log.push(record(log, "A", profiles[0], 2, { at: 30100, amount: 15 }));
  log.push(record(log, "A", profiles[0], 2, { at: 30200, amount: 15 }));
  log.push(record(log, "A", profiles[0], 2, { at: 30300, amount: 15 }));

  expect(log.slice(0, 3).map((e) => [e.paid, e.match, e.funded])).toEqual([
    [15, 15, 30],
    [15, 0, 45],
    [0, 0, 45],
  ]);
  expect(log[2].reason).toBe("Closed task");
  expect(log[6].reason).toContain("Burst");
  // Finding the receipt for Photo session (index 0) must return #2 (index 1), not the trailing blocked #7
  expect(findTaskReceiptIndex(log, "A", 0)).toBe(1);
  expect(log[1].funded).toBe(45);
});

test("four funding states: full, partial (task & pool), exhausted, and direct", () => {
  // 1. Full 1:1 match
  const full = quote([], "A", profiles[0], 0, 15);
  expect(full.matchState).toBe("full");
  expect([full.paid, full.match]).toEqual([15, 15]);

  // 2a. Partial match capped by task remaining balance (RM 30 on RM 45 task -> RM 15 match)
  const partialTask = quote([], "A", profiles[0], 0, 30);
  expect(partialTask.matchState).toBe("partial");
  expect(partialTask.matchLimit).toBe("task");
  expect([partialTask.paid, partialTask.match]).toEqual([30, 15]);

  // 2a-direct. Direct completion when donor covers full remaining balance (RM 65 -> RM 45, match 0)
  const directCover = quote([], "A", profiles[0], 0, 65);
  expect(directCover.matchState).toBe("direct_completion");
  expect([directCover.paid, directCover.match]).toEqual([45, 0]);

  // After RM 15 + RM 15, remaining RM 15 covered by RM 15 gift is direct_completion, then funded
  const taskLog: Entry[] = [record([], "A", profiles[0], 0, { at: 0, amount: 15 })];
  const closingQuote = quote(taskLog, "A", profiles[0], 0, 15);
  expect(closingQuote.matchState).toBe("direct_completion");
  expect([closingQuote.paid, closingQuote.match]).toEqual([15, 0]);
  taskLog.push(record(taskLog, "A", profiles[0], 0, { at: 15000, amount: 15 }));
  const fundedQuote = quote(taskLog, "A", profiles[0], 0, 15);
  expect(fundedQuote.matchState).toBe("funded");
  expect([fundedQuote.paid, fundedQuote.match, fundedQuote.due]).toEqual([0, 0, 0]);

  // 2b & 3. Partial match capped by remaining pool, then exhausted pool
  const log: Entry[] = [];
  for (let i = 0; i < 7; i++) {
    log.push(
      record(log, `S-${i}`, profiles[0], 2, { at: i * 11000, amount: 65 }),
    );
  }
  // 7 * 65 = 455 used, 45 remaining in pool
  const partialPool = quote(log, "S-7", profiles[0], 2, 65);
  expect(partialPool.matchState).toBe("partial");
  expect(partialPool.matchLimit).toBe("pool");
  expect([partialPool.paid, partialPool.match, partialPool.balance]).toEqual([
    65, 45, 45,
  ]);
  log.push(record(log, "S-7", profiles[0], 2, { at: 80000, amount: 65 }));

  const exhausted = quote(log, "S-8", profiles[0], 2, 65);
  expect(exhausted.matchState).toBe("exhausted");
  expect([exhausted.paid, exhausted.match, exhausted.balance]).toEqual([
    65, 0, 0,
  ]);

  // 4. Direct funding (lower risk profile, Shih Tzu)
  const direct = quote([], "B", profiles[3], 0, 15);
  expect(direct.matchState).toBe("direct");
  expect([direct.paid, direct.match]).toEqual([15, 0]);
});

test("pool cannot overdraw across cases and quote defends against negative/NaN amounts", () => {
  const log: Entry[] = [];
  for (let i = 0; i < 40; i++)
    log.push(
      record(log, String(i), profiles[0], 1, { at: i * 11000, amount: 30 }),
    );
  expect(log.reduce((s, e) => s + e.match, 0)).toBe(pool);
  expect(log.at(-1)?.match).toBe(0);

  for (const bad of [-50, 0, Number.NaN, Number.POSITIVE_INFINITY, -Infinity]) {
    const q = quote([], "SAFE", profiles[0], 0, bad);
    expect(q.paid).toBe(0);
    expect(q.match).toBe(0);
    expect(Number.isFinite(q.paid)).toBe(true);
    expect(Number.isFinite(q.match)).toBe(true);
  }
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

test("transparent and solid blank photos are rejected while textured photos pass", () => {
  const w = 64,
    h = 64;
  // 1. Fully transparent image (alpha = 0 everywhere)
  const transparent = new Uint8ClampedArray(w * h * 4);
  const resTransparent = validatePhotoPixels(transparent, w, h);
  expect(resTransparent.ok).toBe(false);

  // 2. Solid white opaque image
  const solidWhite = new Uint8ClampedArray(w * h * 4).fill(255);
  const resWhite = validatePhotoPixels(solidWhite, w, h);
  expect(resWhite.ok).toBe(false);

  // 3. Solid gray opaque image
  const solidGray = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) {
    solidGray[i * 4] = 128;
    solidGray[i * 4 + 1] = 128;
    solidGray[i * 4 + 2] = 128;
    solidGray[i * 4 + 3] = 255;
  }
  expect(validatePhotoPixels(solidGray, w, h).ok).toBe(false);

  // 4. Striped textured opaque image passes
  const striped = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const v = x % 2 === 0 ? 20 : 230;
      striped[i] = v;
      striped[i + 1] = v;
      striped[i + 2] = v;
      striped[i + 3] = 255;
    }
  }
  expect(validatePhotoPixels(striped, w, h).ok).toBe(true);
});

test("flat black pixels fail focus and exposure in analyze()", () => {
  const metrics = analyze(new Uint8ClampedArray(400), 10, 10, 10);
  expect(metrics[0].value).toBe(0);
  expect(metrics[1].value).toBe(0);
  expect(metrics.every((x) => Number.isFinite(x.value))).toBe(true);
  expect(metrics[0].raw).toContain("Sharpness");
  expect(metrics[4].raw).toContain("Colour richness");
});

test("breed labels preserve raw code 0 and detect species-breed mismatches", () => {
  expect(formatBreed("0")).toBe("Unspecified breed (0)");
  expect(formatBreed("Mixed Breed")).toBe("Mixed Breed");
  expect(
    speciesMismatch({ ...profiles[0], Type: "Cat", Breed1: "Shih Tzu" }),
  ).toContain("Dog");
  expect(
    speciesMismatch({ ...profiles[0], Type: "Dog", Breed1: "Siamese" }),
  ).toContain("Cat");
  expect(
    speciesMismatch({ ...profiles[0], Type: "Dog", Breed1: "Shih Tzu" }),
  ).toBeNull();
  expect(
    speciesMismatch({ ...profiles[0], Type: "Cat", Breed1: "Mixed Breed" }),
  ).toBeNull();
  expect(
    speciesMismatch({ ...profiles[0], Type: "Dog", Breed1: "0" }),
  ).toBeNull();
});

test("cost assumptions reconcile with button mixes and effective match share", () => {
  for (const r of report.economics) {
    expect(r.net).toBe(r.gross - r.fees - r.cloud);
    expect(r.effectiveShare).toBeCloseTo(r.match / r.gifts, 5);
    expect(r.mix.length).toBeGreaterThan(0);
  }
  expect(report.economics[2].effectiveShare).toBeCloseTo(500 / 3600, 5);
});
