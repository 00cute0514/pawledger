import { score } from "../src/model";
import { inputs, expected } from "../src/ml/parity.json";
const vectors = [
  {},
  { Vaccinated: "Yes" },
  { Sterilized: "Yes" },
  { PhotoAmt: 5 },
  { Fee: 0 },
].flatMap((edit) => inputs.map((p) => ({ ...p, ...edit })));
export function measure() {
  const check = (pred: number[]) =>
    Math.max(...pred.map((p, i) => Math.abs(p - expected[i])));
  const warmup = check(vectors.map(score));
  const trials = Array.from({ length: 5 }, () => {
    const t = performance.now();
    const pred = vectors.map(score);
    const elapsed = performance.now() - t;
    return {
      count: pred.length,
      ms: elapsed,
      meanMs: elapsed / pred.length,
      maxError: check(pred),
    };
  });
  return { warmup, trials };
}
