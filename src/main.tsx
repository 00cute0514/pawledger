import React, { useState, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  HandHeart,
  NotebookPen,
  Aperture,
  ReceiptText,
  ShieldCheck,
  Scale,
  ChevronLeft,
  ChevronRight,
  Camera,
  Syringe,
  Stethoscope,
  ArrowRight,
  CircleCheck,
  Plus,
  Leaf,
  ArrowLeftRight,
  ImageUp,
  PencilLine,
} from "lucide-react";
import {
  profiles,
  rows,
  categories,
  fields,
  numbers,
  limits,
  score,
  care,
  changes,
  active,
  pct,
  points,
  rm,
  type Profile,
} from "./model";
import { record, quote, gifts, simulate, pool, type Entry } from "./ledger";
import { readPhoto } from "./photo";
import report from "./ml/report.json";
import "@fontsource-variable/dm-sans";
import "@fontsource-variable/fraunces";
import "./style.css";

const nav = ["Sponsor", "Profile", "Photos", "Ledger", "Guard", "Costs"];
const icons = [
  HandHeart,
  NotebookPen,
  Aperture,
  ReceiptText,
  ShieldCheck,
  Scale,
];
const taskIcons = [Camera, Syringe, Stethoscope];
const captions: Record<keyof Profile, string> = {
  Age: "Age in months",
  Fee: "Fee in RM",
  PhotoAmt: "Photo count",
  Type: "Species",
  Breed1: "Breed",
  Gender: "Sex",
  Color1: "Coat",
  Color2: "Second colour",
  MaturitySize: "Adult size",
  FurLength: "Fur",
  Vaccinated: "Vaccinated",
  Sterilized: "Sterilized",
  Health: "Health",
};
const labels = ["Conservative", "Base", "Optimistic"];
const sample = (i: number) => "Record " + String(rows[i] + 1).padStart(5, "0");
type Picture = Awaited<ReturnType<typeof readPhoto>>;
type Case = { id: string; p: Profile; picture?: Picture };
const library = profiles.map((p, i): Case => ({ id: sample(i), p }));
const initialTask = (p: Profile) => care.findIndex((_, i) => active(p, i));
function Bar({ value }: { value: number }) {
  return (
    <div className="bar">
      <span style={{ width: value * 100 + "%" }} />
    </div>
  );
}
function Pair({ name, v }: { name: string; v: React.ReactNode }) {
  return (
    <div className="pair">
      <span>{name}</span>
      <strong>{v}</strong>
    </div>
  );
}

function Editor({
  profile,
  save,
}: {
  profile: Profile;
  save: (p: Profile) => void;
}) {
  const [draft, set] = useState(profile);
  const [compare, setCompare] = useState(false);
  const [gap, setGap] = useState(30);
  const [invalid, setInvalid] = useState<string[]>([]);
  const prob = score(draft);
  return (
    <section className={"spread editor " + (compare ? "compare" : "")}>
      <div className="switcher choices">
        <button aria-pressed={!compare} onClick={() => setCompare(false)}>
          Edit fields
        </button>
        <button aria-pressed={compare} onClick={() => setCompare(true)}>
          Compare changes
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (!invalid.length) save(draft);
        }}
      >
        <h1>Animal profile</h1>
        <p>Start with a record. Edit the fields to create a local case.</p>
        <div className="formGrid">
          {[...fields.slice(0, 3), ...numbers, ...fields.slice(3)].map(
            (key) => (
              <label key={key}>
                {captions[key]}
                {key in limits ? (
                  <input
                    aria-label={captions[key]}
                    type="number"
                    required
                    min={0}
                    max={limits[key as keyof typeof limits]}
                    defaultValue={draft[key]}
                    onChange={(e) => {
                      const valid = e.target.validity.valid;
                      setInvalid((old) =>
                        valid
                          ? old.filter((k) => k !== key)
                          : [...new Set([...old, key])],
                      );
                      if (valid)
                        set({ ...draft, [key]: e.target.valueAsNumber });
                    }}
                  />
                ) : (
                  <select
                    value={draft[key]}
                    onChange={(e) => set({ ...draft, [key]: e.target.value })}
                  >
                    {categories[key as keyof typeof categories].map((o) => (
                      <option key={o}>{o}</option>
                    ))}
                  </select>
                )}
              </label>
            ),
          )}
        </div>
        <button className="primary" disabled={invalid.length > 0}>
          {invalid.length ? "Check highlighted fields" : "Use this profile"}{" "}
          <ArrowRight />
        </button>
      </form>
      <article className="sheet">
        <h2>What might change?</h2>
        {invalid.length ? (
          <p>
            Enter whole numbers within the limits. Age 0–255, fee 0–2,000,
            photos 0–30.
          </p>
        ) : (
          <>
            <Pair name="Estimated adoption" v={pct(prob)} />
            {changes.map((item) => {
              const after = score(item.change(draft)),
                d = after - prob;
              return (
                <div className="change" key={item.name}>
                  <span>
                    {item.name}
                    <small>
                      {pct(prob)} to {pct(after)}
                    </small>
                  </span>
                  <b>
                    {points(d)}
                    <small>{(d * gap).toFixed(2)} days freed</small>
                  </b>
                </div>
              );
            })}
            <label className="range">
              Assumed stay gap{" "}
              <input
                type="range"
                min="0"
                max="90"
                value={gap}
                onChange={(e) => setGap(+e.target.value)}
              />
              {gap} d
            </label>
            <small>
              One change at a time. Photo sessions bring the count to at least
              five. Days freed = assumed gap × probability change. No dates or
              causal effects were observed. Ask a vet about care.
            </small>
          </>
        )}
        <button
          className="primary mobileSave"
          disabled={invalid.length > 0}
          onClick={() => save(draft)}
        >
          Use this profile <ArrowRight />
        </button>
      </article>
    </section>
  );
}

function Photos({
  current,
  save,
}: {
  current: Case;
  save: (p: Profile, img: Picture) => void;
}) {
  const [pic, setPic] = useState<Picture | undefined>(current.picture);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const next = { ...current.p, PhotoAmt: Math.min(30, current.p.PhotoAmt + 1) };
  const tip = pic && [...pic.metrics].sort((a, b) => a.value - b.value)[0];
  async function load(f?: File) {
    if (!f || busy) return;
    setBusy(true);
    setError("");
    setPic(undefined);
    try {
      setPic(await readPhoto(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Select a different file.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section className="spread photos">
      <div>
        <h1>Photo clinic</h1>
        <p>Local only. JPEG, PNG or WebP up to 10 MB.</p>
        <input
          hidden
          ref={fileInput}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={(e) => {
            load(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button
          className="upload"
          disabled={busy}
          onClick={() => fileInput.current?.click()}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            load(e.dataTransfer.files[0]);
          }}
        >
          {pic ? (
            <img src={pic.src} alt="Selected portrait" />
          ) : (
            <ImageUp size={50} />
          )}
          <span>
            {busy
              ? "Reading pixels…"
              : pic
                ? "Replace photo"
                : "Choose a photo"}
          </span>
        </button>
        {error && <p role="alert">{error}</p>}
      </div>
      {pic && tip ? (
        <article className="sheet">
          <h2>
            {pic.width} × {pic.height} px
          </h2>
          <div className="metrics">
            {pic.metrics.map((m) => (
              <div key={m.label} title={m.tip}>
                <div>
                  {m.label}
                  <small>{m.raw}</small>
                </div>
                <Bar value={m.value / 100} />
                <b>{m.value}</b>
              </div>
            ))}
          </div>
          <p>
            {tip.value < 75
              ? tip.tip
              : "Check that both eyes are clear at full size."}
          </p>
          <small>
            Scores use pixel heuristics. Only photo count affects the model.
          </small>
          <button
            className="primary"
            disabled={current.p.PhotoAmt === 30 || current.picture === pic}
            onClick={() => save(next, pic)}
          >
            {current.picture === pic
              ? "Already added"
              : current.p.PhotoAmt === 30
                ? "At 30 photos"
                : "Add photo " +
                  next.PhotoAmt +
                  " / " +
                  pct(score(current.p)) +
                  " to " +
                  pct(score(next))}
          </button>
        </article>
      ) : (
        <article className="sheet">
          <h2>A clearer first look</h2>
          <p>
            Get down to eye level. Turn the animal towards a window and keep a
            little room above the ears.
          </p>
          <p>
            We measure focus, exposure, contrast, framing, colour and
            resolution. You decide whether to add the shot.
          </p>
          <small>
            The checks cannot identify a pet or judge its health. The model uses
            photo count only.
          </small>
        </article>
      )}
    </section>
  );
}

function Pages({ items, limit }: { items: React.ReactNode[]; limit: number }) {
  const [page, set] = useState(0);
  const count = Math.ceil(items.length / limit);
  return (
    <>
      {items.slice(page * limit, (page + 1) * limit)}
      {count > 1 && (
        <div className="pager">
          <button
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => set(page - 1)}
          >
            <ChevronLeft />
          </button>
          <span>
            Page {page + 1} of {count}
          </span>
          <button
            aria-label="Next page"
            disabled={page === count - 1}
            onClick={() => set(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
}

function Ledger({ log, back }: { log: Entry[]; back: () => void }) {
  const [id, setId] = useState(log.length - 1);
  const entry = log[id];
  return (
    <section className="spread ledger">
      <div>
        <h1>Care ledger</h1>
        <p>Simulated receipts for this tab. Reloading starts a new session.</p>
        <div className="history">
          <Pages
            limit={2}
            items={[...log].reverse().map((e, i) => (
              <button
                aria-pressed={id === log.length - i - 1}
                key={i}
                onClick={() => setId(log.length - i - 1)}
              >
                <span>
                  #{log.length - i} / {e.caseId}
                  <small>{care[e.index].name}</small>
                </span>
                <b>{e.reason ? "Blocked" : rm(e.paid + e.match)}</b>
              </button>
            ))}
          />
        </div>
        {!entry && (
          <p>
            No contributions yet. Choose a task to see how the sponsor pool
            works.
          </p>
        )}
        <button className="link" onClick={back}>
          <ChevronLeft /> Back to care
        </button>
      </div>
      {entry ? (
        <article className="sheet ticket">
          <h2>{entry.reason ? "Blocked attempt" : "Receipt #" + (id + 1)}</h2>
          <small>{new Date(entry.at).toLocaleString("en-GB")} / Sandbox</small>
          <Pair name={entry.caseId} v={care[entry.index].name} />
          <Pair name="Visitor" v={rm(entry.paid)} />
          <Pair name="Sponsor" v={rm(entry.match)} />
          <Pair
            name="Task total"
            v={rm(entry.funded) + " of " + rm(care[entry.index].cost)}
          />
          <Pair name="Abuse score" v={entry.risk + "/100"} />
          <p role="status">
            {entry.reason
              ? entry.reason + ". Wait 10 seconds and try again."
              : entry.funded === care[entry.index].cost
                ? "Fully funded. Care is still pending."
                : "Partly funded. Held for this task."}
          </p>
          <small>
            After care, estimated adoption moves from {pct(entry.prob)} to{" "}
            {pct(entry.after)} ({points(entry.delta)}). Association only. No
            charge or transfer.
          </small>
        </article>
      ) : (
        <article className="sheet">
          <h2>Where it would go</h2>
          <p>
            A verified rescue would submit a provider invoice. A reviewer would
            check the work before releasing the reserved amount to the provider.
            Unfulfilled gifts would return to donors.
          </p>
          <small>No money moves in this sandbox.</small>
        </article>
      )}
    </section>
  );
}

function Guard() {
  const [type, setType] = useState(0);
  const [run, setRun] = useState(0);
  const events = simulate(type);
  const blocked = events.filter((e) => e.blocked).length;
  return (
    <section className="spread">
      <div>
        <h1>Traffic guard</h1>
        <p>
          Test 24 attempts against the live rules without spending from the
          pool.
        </p>
        <div className="choices">
          {["Regular gifts", "Rapid burst", "RM 1 spam", "Repeated amount"].map(
            (name, i) => (
              <button
                key={name}
                aria-pressed={i === type}
                onClick={() => {
                  setType(i);
                  setRun(0);
                }}
              >
                {name}
              </button>
            ),
          )}
        </div>
        <button className="primary" onClick={() => setRun(run + 1)}>
          Run traffic test <ShieldCheck />
        </button>
        <p>
          Block at 60 points. Four attempts in 3 seconds score 80. Four
          identical amounts or three gifts below RM 5 in 10 seconds score 60 or
          65. Scores cap at 100.
        </p>
        <small>
          Local controls can be reset. Real payments need server checks.
        </small>
      </div>
      <article className="sheet">
        <h2>
          {run ? "Test " + run + " / " + blocked + " blocked" : "Audit log"}
        </h2>
        {run ? (
          <>
            <Pair name="Allowed" v={24 - blocked + " of 24"} />
            <div
              className="traffic"
              role="img"
              aria-label={blocked + " blocked of 24"}
            >
              {events.map((e) => (
                <span key={e.at} className={e.blocked ? "blocked" : ""} />
              ))}
            </div>
            <div className="audit">
              <Pages
                key={run}
                limit={4}
                items={events.map((e) => (
                  <Pair
                    key={e.at}
                    name={e.at / 1000 + "s / " + rm(e.amount)}
                    v={(e.reason || "Allow") + " / " + e.risk}
                  />
                ))}
              />
            </div>
          </>
        ) : (
          <p>Choose a pattern and run the test to inspect each decision.</p>
        )}
      </article>
    </section>
  );
}

function Costs() {
  const [level, set] = useState(1);
  const r = report.economics[level];
  return (
    <section className="spread costs">
      <div>
        <h1>Unit economics</h1>
        <p>
          Monthly plan for 1,000 active visitors. Sandbox receipts have no cash
          value.
        </p>
        <div className="choices">
          {labels.map((name, i) => (
            <button
              key={name}
              aria-pressed={level === i}
              onClick={() => set(i)}
            >
              {name}
            </button>
          ))}
        </div>
        <Pair name="Conversion" v={r.donors / 10 + "%"} />
        <Pair name="One gift each" v={rm(r.gift)} />
        <Pair name="Matched volume" v={pct(r.matchedShare)} />
        <Pair name="Sponsor cap" v={rm(pool)} />
        <p>
          Static preview with local scoring costs USD 0.00 within free limits.
        </p>
      </div>
      <article className="sheet">
        <h2>{rm(r.net)} for care</h2>
        <Pair name="Visitor gifts" v={rm(r.gifts)} />
        <Pair name="Sponsor pool" v={rm(r.match)} />
        <div className="stack">
          <span style={{ width: pct(r.gifts / r.gross) }} />
        </div>
        <Pair name="Total raised" v={rm(r.gross)} />
        <Pair name="Processing" v={rm(r.fees)} />
        <Pair name="Cloud allowance" v={rm(r.cloud)} />
        <p>
          3% + RM 1 per gift. Free sponsor settlement. Cloud budget in RM covers
          API (45), storage (30) and monitoring (15).
        </p>
        <small>Excludes labour, taxes, disputes and compliance.</small>
      </article>
    </section>
  );
}

function App() {
  const [page, go] = useState(0);
  const [cases, setCases] = useState(library);
  const [cursor, position] = useState(0);
  const [index, task] = useState(0);
  const [amount, gift] = useState(15);
  const [log, setLog] = useState<Entry[]>([]);
  const current = cases[cursor],
    p = current.p;
  const changeCase = (shift: number) => {
    const i = (cursor + shift + cases.length) % cases.length;
    position(i);
    task(initialTask(cases[i].p));
    gift(15);
  };
  const save = (profile: Profile, picture?: Picture) => {
    const id = "Local " + (cases.length - library.length + 1);
    setCases([...cases, { id, p: profile, picture }]);
    position(cases.length);
    task(initialTask(profile));
    gift(15);
    go(0);
  };
  const q = quote(log, current.id, p, Math.max(index, 0), amount);
  const item = care[index];
  const delta = item ? score(item.change(p)) - q.prob : 0;
  function sponsor() {
    const entry = record(log, current.id, p, index, { at: Date.now(), amount });
    setLog([...log, entry]);
    go(3);
  }
  return (
    <div className="app">
      <header>
        <button className="brand" onClick={() => go(0)}>
          <img src="./paw.svg" alt="" />
          PawLedger
        </button>
        <nav>
          {nav.map((name, i) => {
            const Icon = icons[i];
            return (
              <button
                key={name}
                aria-current={page === i ? "page" : undefined}
                onClick={() => go(i)}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </nav>
        <span className="sandbox">
          <Leaf /> Sandbox
        </span>
      </header>
      <main key={page}>
        {page === 0 && (
          <section className="home">
            <div className="case">
              <div
                className={
                  "portrait " + p.Type + (current.picture ? " custom" : "")
                }
                style={
                  current.picture
                    ? { backgroundImage: "url(" + current.picture.src + ")" }
                    : {}
                }
              >
                <span className="tag">
                  {current.picture ? "Local photo" : "Illustration"} /{" "}
                  {current.id}
                </span>
              </div>
              <div className="caption">
                <div>
                  <h2 className={p.Breed1.length > 16 ? "longName" : ""}>
                    {p.Breed1}
                  </h2>
                  <small>
                    {p.Gender} {p.Type.toLowerCase()}, {p.Age} months
                  </small>
                  <small className="mobileCaption">
                    {current.picture ? "Local photo" : current.id + " / Art"}
                  </small>
                </div>
                <div className="arrows">
                  <button
                    aria-label="Previous animal"
                    onClick={() => changeCase(-1)}
                  >
                    <ChevronLeft />
                  </button>
                  <button
                    aria-label="Next animal"
                    onClick={() => changeCase(1)}
                  >
                    <ChevronRight />
                  </button>
                </div>
              </div>
              <div className="record">
                <span>
                  Non-adoption risk <b>{pct(1 - q.prob)}</b>
                </span>
                <button className="link" onClick={() => go(1)}>
                  <PencilLine /> Edit profile
                </button>
              </div>
            </div>
            <div className="offer">
              <h1>Sponsor a care task</h1>
              <p className="intro">
                {q.eligible
                  ? "This profile falls in the highest risk quarter. A local pet food sponsor can match your gift 1:1."
                  : "Matching is reserved for the highest risk quarter. Your gift still funds the selected task."}
              </p>
              <div className="tasks">
                {care.map((c, i) => {
                  const Icon = taskIcons[i],
                    done = quote(log, current.id, p, i, amount).due === 0;
                  return (
                    <button
                      key={c.name}
                      aria-pressed={i === index}
                      disabled={!active(p, i)}
                      onClick={() => task(i)}
                    >
                      <Icon />
                      <span>{c.name}</span>
                      <b>
                        {!active(p, i) ? "N/A" : done ? "Funded" : rm(c.cost)}
                      </b>
                      {i === index ? (
                        <CircleCheck />
                      ) : (
                        <span className="circle" />
                      )}
                    </button>
                  );
                })}
              </div>
              {item ? (
                <>
                  <div className="scenario">
                    <span>Adoption estimate after care</span>
                    <b>
                      {pct(q.prob)} to {pct(q.prob + delta)}
                    </b>
                  </div>
                  <small>
                    {points(delta)} in the model. Association only.{" "}
                    <button className="inline" onClick={() => go(1)}>
                      Explore assumptions
                    </button>
                  </small>
                  <div className="progress">
                    <strong>
                      {rm(q.funded)} of {rm(item.cost)}
                    </strong>
                    <span>{rm(q.balance)} in pool</span>
                  </div>
                  <Bar value={q.funded / item.cost} />
                  {q.due > 0 ? (
                    <>
                      <div className="gifts">
                        {gifts.map((g) => (
                          <button
                            key={g}
                            aria-pressed={amount === g}
                            onClick={() => gift(g)}
                          >
                            {rm(g)}
                          </button>
                        ))}
                      </div>
                      <button className="primary" onClick={sponsor}>
                        <HandHeart /> Simulate {rm(q.paid)} gift
                        {q.match > 0 && " + " + rm(q.match) + " match"}
                      </button>
                      <small className="disclaimer">
                        {q.paid < amount
                          ? "Gift capped at the remaining cost. "
                          : ""}
                        No charge. This session resets on reload.
                      </small>
                    </>
                  ) : (
                    <button className="primary" onClick={() => go(3)}>
                      Funded / View ledger <ReceiptText />
                    </button>
                  )}
                </>
              ) : (
                <p>
                  No open tasks. Check care status and photo count or choose
                  another record.
                </p>
              )}
            </div>
          </section>
        )}
        {page === 1 && <Editor profile={p} save={save} />}
        {page === 2 && <Photos current={current} save={save} />}
        {page === 3 && <Ledger log={log} back={() => go(0)} />}
        {page === 4 && <Guard />}
        {page === 5 && <Costs />}
      </main>
      <footer>
        <span>
          <Leaf /> Historical PetFinder.my data / 11,537 records
        </span>
        <button className="link" onClick={() => go(1)}>
          <Plus /> New profile
        </button>
        <span>
          <ArrowLeftRight /> Simulated funding only
        </span>
      </footer>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
if (
  import.meta.env.PROD &&
  "serviceWorker" in navigator &&
  window.top === window
)
  navigator.serviceWorker.register("./sw.js").catch(() => {});
