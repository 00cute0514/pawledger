import data from "./ml/trained_model.json";

export type Profile = (typeof data.profiles)[number];
type Node = number | [number, number, Node, Node];
const trees = data.trees as Node[];
export const { categories, profiles, rows, threshold } = data;
export const fields = Object.keys(categories) as Array<keyof typeof categories>;
export const limits = { Age: 255, Fee: 2000, PhotoAmt: 30 };
export const numbers = Object.keys(limits) as Array<keyof typeof limits>;
const vocabulary = fields.map(
  (key) => new Map(categories[key].map((v, i) => [v, i])),
);

export function score(profile: Profile) {
  const x = data.numeric.map((key) => Number(profile[key as keyof Profile]));
  fields.forEach((key, i) => {
    const index = vocabulary[i].get(profile[key]);
    const offset = x.length;
    x.length += vocabulary[i].size;
    if (index !== undefined) x[offset + index] = 1;
  });
  let margin = 0;
  for (let n of trees) {
    while (typeof n !== "number") n = (x[n[0]] ?? 0) <= n[1] ? n[2] : n[3];
    margin += n;
  }
  return 1 / (1 + Math.exp(-(margin * data.slope + data.offset)));
}

export const care = [
  {
    name: "Photo session",
    cost: 45,
    change: (p: Profile) => ({ ...p, PhotoAmt: Math.max(5, p.PhotoAmt) }),
  },
  {
    name: "Vaccination",
    cost: 65,
    change: (p: Profile) => ({ ...p, Vaccinated: "Yes" }),
  },
  {
    name: "Sterilization",
    cost: 150,
    change: (p: Profile) => ({ ...p, Sterilized: "Yes" }),
  },
];
export const changes = [
  ...care,
  { name: "Waive fee", change: (p: Profile) => ({ ...p, Fee: 0 }) },
];
export const active = (p: Profile, i: number) =>
  [p.PhotoAmt < 5, p.Vaccinated === "No", p.Sterilized === "No"][i];
export const pct = (x: number) => (100 * x).toFixed(1) + "%";
export const points = (x: number) =>
  (x > 0 ? "+" : "") + (100 * x).toFixed(2) + " pp";
export const rm = (x: number) =>
  "RM " + x.toLocaleString("en-MY", { maximumFractionDigits: 2 });
