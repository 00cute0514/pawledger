import { active, care, score, threshold, type Profile } from "./model";

export type Attempt = { at: number; amount: number };
export function inspect(history: Attempt[], { at, amount }: Attempt) {
  const recent = history.filter((h) => at - h.at < 10000);
  const burst = recent.filter((h) => at - h.at < 3000).length >= 3;
  const repeats = recent.filter((h) => h.amount === amount).length >= 3;
  const micro = amount < 5 && recent.filter((h) => h.amount < 5).length >= 2;
  const risk = Number(burst) * 80 + Number(repeats) * 60 + Number(micro) * 65;
  const reasons = [
    burst ? "Burst" : "",
    repeats ? "Repeats" : "",
    micro ? "Micro-spam" : "",
  ].filter(Boolean);
  return {
    risk: Math.min(100, risk),
    reason: reasons.join(" + "),
    blocked: risk >= 60,
  };
}
export function simulate(type: number) {
  const events: Attempt[] = [];
  return Array.from({ length: 24 }, (_, i) => {
    const e = {
      at: i * [4500, 125, 2200, 2700][type],
      amount: type === 2 ? 1 : type === 3 ? 15 : [15, 30, 65][i % 3],
    };
    const result = { ...e, ...inspect(events, e) };
    events.push(e);
    return result;
  });
}

export const pool = 500;
export const gifts = [15, 30, 65];
export type Entry = Attempt & {
  caseId: string;
  index: number;
  paid: number;
  match: number;
  funded: number;
  delta: number;
  prob: number;
  after: number;
  risk: number;
  reason: string;
};

export function quote(
  log: Entry[],
  caseId: string,
  p: Profile,
  index: number,
  amount: number,
) {
  const item = care[index];
  const used = log.reduce((sum, e) => sum + e.match, 0);
  const funded = log.reduce(
    (sum, e) =>
      e.caseId === caseId && e.index === index ? sum + e.paid + e.match : sum,
    0,
  );
  const due = item.cost - funded;
  const paid = Math.min(amount, due);
  const prob = score(p);
  const eligible = 1 - prob >= threshold;
  const match = eligible ? Math.min(paid, pool - used, due - paid) : 0;
  return { funded, paid, match, prob, eligible, due, balance: pool - used };
}

export function record(
  log: Entry[],
  caseId: string,
  p: Profile,
  index: number,
  event: Attempt,
): Entry {
  const { at, amount } = event;
  const q = quote(log, caseId, p, index, amount);
  const flag = inspect(log, event);
  const reason =
    flag.reason ||
    (!gifts.includes(amount)
      ? "Invalid amount"
      : !active(p, index) || q.due <= 0
        ? "Closed task"
        : "");
  const paid = reason ? 0 : q.paid,
    match = reason ? 0 : q.match;
  const after = score(care[index].change(p));
  return {
    caseId,
    index,
    at,
    amount,
    paid,
    match,
    risk: flag.risk,
    reason,
    prob: q.prob,
    funded: q.funded + paid + match,
    after,
    delta: after - q.prob,
  };
}
