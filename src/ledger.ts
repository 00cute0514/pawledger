import { active, care, isEligible, score, type Profile } from "./model";

export type Attempt = { at: number; amount: number };
export const pool = 500;
export const gifts = [15, 30, 65];

export function inspect(history: Attempt[], { at, amount }: Attempt) {
  const recent = history.filter((h) => at - h.at < 10000);
  const burst = recent.filter((h) => at - h.at < 3000).length >= 3;
  const repeats = recent.filter((h) => h.amount === amount).length >= 3;
  const micro = amount < 5 && recent.filter((h) => h.amount < 5).length >= 2;
  const risk = Math.min(
    100,
    Number(burst) * 80 + Number(repeats) * 60 + Number(micro) * 65,
  );
  const flags = [
    burst ? "Burst" : "",
    repeats ? "Repeats" : "",
    micro ? "Micro-spam" : "",
  ].filter(Boolean);
  return {
    risk,
    flags,
    reason: flags.join(" + "),
    blocked: risk >= 60,
  };
}

export type Decision = {
  risk: number;
  riskBlocked: boolean;
  riskReason: string;
  validAmount: boolean;
  taskOpen: boolean;
  allowed: boolean;
  blocked: boolean;
  reason: string;
};

export function evaluateDecision(
  history: Attempt[],
  attempt: Attempt,
  options: { taskOpen?: boolean } = {},
): Decision {
  const riskCheck = inspect(history, attempt);
  const validAmount =
    Number.isFinite(attempt.amount) && gifts.includes(attempt.amount);
  const taskOpen = options.taskOpen ?? true;
  const reasons = [
    !validAmount ? "Invalid amount" : "",
    ...riskCheck.flags,
    !taskOpen ? "Closed task" : "",
  ].filter(Boolean);
  const allowed = validAmount && !riskCheck.blocked && taskOpen;
  return {
    risk: riskCheck.risk,
    riskBlocked: riskCheck.blocked,
    riskReason: riskCheck.reason,
    validAmount,
    taskOpen,
    allowed,
    blocked: !allowed,
    reason: reasons.join(" + "),
  };
}

export function simulate(type: number) {
  const events: Attempt[] = [];
  return Array.from({ length: 24 }, (_, i) => {
    const e = {
      at: i * [4500, 125, 2200, 2700][type],
      amount: type === 2 ? 1 : type === 3 ? 15 : [15, 30, 65][i % 3],
    };
    const result = { ...e, ...evaluateDecision(events, e, { taskOpen: true }) };
    events.push(e);
    return result;
  });
}

export type MatchState =
  | "funded"
  | "full"
  | "partial"
  | "direct_completion"
  | "exhausted"
  | "direct";
export type MatchLimit = "pool" | "task" | null;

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
  riskReason: string;
  validAmount: boolean;
  allowed: boolean;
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
  const due = item ? Math.max(0, item.cost - funded) : 0;
  const balance = Math.max(0, pool - used);
  const safeAmount = Number.isFinite(amount) && amount > 0 ? amount : 0;
  const paid = Math.min(safeAmount, due);
  const prob = score(p);
  const eligible = isEligible(p);
  const match = eligible
    ? Math.min(paid, balance, Math.max(0, due - paid))
    : 0;

  let matchState: MatchState;
  let matchLimit: MatchLimit = null;
  if (due <= 0) {
    matchState = "funded";
  } else if (!eligible) {
    matchState = "direct";
  } else if (balance <= 0) {
    matchState = "exhausted";
    matchLimit = "pool";
  } else if (paid > 0 && match === 0) {
    matchState = "direct_completion";
    matchLimit = "task";
  } else if (paid > 0 && match > 0 && match < paid) {
    matchState = "partial";
    matchLimit = balance < paid && balance <= Math.max(0, due - paid)
      ? "pool"
      : "task";
  } else {
    matchState = "full";
  }

  return {
    funded,
    paid,
    match,
    prob,
    eligible,
    due,
    balance,
    matchState,
    matchLimit,
  };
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
  const taskOpen = Boolean(care[index]) && active(p, index) && q.due > 0;
  const decision = evaluateDecision(log, event, { taskOpen });
  const paid = decision.allowed ? q.paid : 0;
  const match = decision.allowed ? q.match : 0;
  const after = care[index] ? score(care[index].change(p)) : q.prob;
  return {
    caseId,
    index,
    at,
    amount,
    paid,
    match,
    risk: decision.risk,
    riskReason: decision.riskReason,
    validAmount: decision.validAmount,
    allowed: decision.allowed,
    reason: decision.reason,
    prob: q.prob,
    funded: q.funded + paid + match,
    after,
    delta: after - q.prob,
  };
}

export function findTaskReceiptIndex(
  log: Entry[],
  caseId: string,
  taskIndex: number,
): number {
  for (let i = log.length - 1; i >= 0; i--) {
    const e = log[i];
    if (
      e.caseId === caseId &&
      e.index === taskIndex &&
      !e.reason &&
      e.paid + e.match > 0
    ) {
      return i;
    }
  }
  return log.length - 1;
}
