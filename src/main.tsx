import React, { useState, useRef, useEffect } from "react";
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
  FileText,
  X,
  AlertTriangle,
  Wifi,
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
  formatBreed,
  speciesMismatch,
  type Profile,
} from "./model";
import {
  record,
  quote,
  gifts,
  simulate,
  pool,
  findTaskReceiptIndex,
  type Entry,
} from "./ledger";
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
      <span style={{ width: Math.max(0, Math.min(1, value)) * 100 + "%" }} />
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

function matchCopy(q: ReturnType<typeof quote>) {
  if (q.matchState === "funded") {
    return {
      badge: "Task funded",
      tone: "direct",
      text: `This task is fully funded; ${rm(q.balance)} remains in the sponsor pool for open tasks.`,
    };
  }
  if (q.matchState === "direct") {
    return {
      badge: "Direct funding",
      tone: "direct",
      text: "Matching is reserved for the highest-risk quarter. Your gift funds the selected task directly.",
    };
  }
  if (q.matchState === "exhausted") {
    return {
      badge: "Pool exhausted",
      tone: "exhausted",
      text: "This profile qualifies, but the RM 500 sponsor pool is exhausted. Your gift now funds the task directly.",
    };
  }
  if (q.matchState === "direct_completion") {
    return {
      badge: "Direct completion",
      tone: "direct",
      text: `Direct completion: your ${rm(q.paid)} gift covers the remaining ${rm(q.due)} alone (RM 0 match), preserving the sponsor pool.`,
    };
  }
  if (q.matchState === "partial") {
    if (q.matchLimit === "pool") {
      return {
        badge: "Partial match",
        tone: "partial",
        text: `Partial match: only ${rm(q.balance)} remains in the sponsor pool, so your ${rm(q.paid)} gift receives a ${rm(q.match)} match.`,
      };
    }
    return {
      badge: "Partial match",
      tone: "partial",
      text: `Partial match: capped at ${rm(q.match)} by the task's remaining balance (${rm(q.due)} left).`,
    };
  }
  return {
    badge: "1:1 Match available",
    tone: "full",
    text: "This profile falls in the highest-risk quarter. A local pet food sponsor matches your gift 1:1.",
  };
}

function Editor({
  profile,
  currentPicture,
  save,
}: {
  profile: Profile;
  currentPicture?: Picture;
  save: (p: Profile, picture?: Picture) => void;
}) {
  const [draft, set] = useState(profile);
  const [compare, setCompare] = useState(false);
  const [gap, setGap] = useState(30);
  const [invalid, setInvalid] = useState<string[]>([]);
  const [keepPhoto, setKeepPhoto] = useState(Boolean(currentPicture));
  const prob = score(draft);
  const mismatch = speciesMismatch(draft);
  const handleSave = () => {
    if (!invalid.length) save(draft, keepPhoto ? currentPicture : undefined);
  };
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
          handleSave();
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
                    aria-label={captions[key]}
                    value={draft[key]}
                    onChange={(e) => set({ ...draft, [key]: e.target.value })}
                  >
                    {categories[key as keyof typeof categories].map((o) => (
                      <option key={o} value={o}>
                        {key === "Breed1" ? formatBreed(o) : o}
                      </option>
                    ))}
                  </select>
                )}
              </label>
            ),
          )}
        </div>
        {mismatch && (
          <p className="warning" role="status">
            <AlertTriangle /> <span>{mismatch}</span>
          </p>
        )}
        {draft.Breed1 === "0" && (
          <small className="breedNote">
            Unspecified breed (0) preserves an uncoded historical PetFinder
            record.
          </small>
        )}
        {currentPicture && (
          <label className="checkRow">
            <input
              type="checkbox"
              checked={keepPhoto}
              onChange={(e) => setKeepPhoto(e.target.checked)}
            />
            <span>
              Keep attached local photo on new case
              <small>
                {keepPhoto
                  ? "The new local case keeps this photo; the original stays unchanged."
                  : "The new local case switches back to the species illustration."}
              </small>
            </span>
          </label>
        )}
        <button className="primary" disabled={invalid.length > 0}>
          {invalid.length ? "Check highlighted fields" : "Use this profile"}{" "}
          <ArrowRight />
        </button>
      </form>
      <article className="sheet">
        <h2>What might change?</h2>
        {invalid.length ? (
          <p>
            Enter whole numbers within the limits. Age 0-255, fee 0-2,000,
            photos 0-30.
          </p>
        ) : (
          <>
            <Pair name="Estimated adoption" v={pct(prob)} />
            {changes.map((item) => {
              const after = score(item.change(draft)),
                d = after - prob,
                days = d * gap;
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
                    {gap > 0 && (
                      <small>
                        {Math.abs(days) < 0.005
                          ? "0.00 days change"
                          : days > 0
                            ? days.toFixed(2) + " days freed"
                            : Math.abs(days).toFixed(2) + " more days"}
                      </small>
                    )}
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
              {gap === 0 ? "Off (0 d)" : gap + " d"}
            </label>
            <small>
              One change at a time. Photo sessions bring the count to at least
              five.{" "}
              {gap > 0
                ? "Day estimates = assumed gap x probability change (positive = days freed, negative = more days)."
                : "Set stay gap above 0 days to view hypothetical stay changes."}{" "}
              No dates or causal effects were observed. Ask a vet about care.
            </small>
          </>
        )}
        <button
          className="primary mobileSave"
          disabled={invalid.length > 0}
          onClick={handleSave}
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
              ? "Reading pixels..."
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
            {pic.width} x {pic.height} px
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
            Scores use transparent pixel heuristics. Blank or transparent files
            are rejected. Only photo count affects the model.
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
            We measure sharpness (focus), brightness (exposure), tone range
            (contrast), central detail (framing), colour richness and
            resolution. You decide whether to add the shot.
          </p>
          <small>
            The checks cannot identify a pet or judge its health. Blank or fully
            transparent files are rejected. The model uses photo count only.
          </small>
        </article>
      )}
    </section>
  );
}

function Pages({
  items,
  limit,
  page: controlledPage,
  onPageChange,
}: {
  items: React.ReactNode[];
  limit: number;
  page?: number;
  onPageChange?: (nextPage: number) => void;
}) {
  const [innerPage, setInnerPage] = useState(0);
  const count = Math.ceil(items.length / limit);
  const rawPage = controlledPage ?? innerPage;
  const page = count > 0 ? Math.max(0, Math.min(rawPage, count - 1)) : 0;
  const setPage = (next: number) => {
    if (onPageChange) onPageChange(next);
    else setInnerPage(next);
  };
  return (
    <>
      {items.slice(page * limit, (page + 1) * limit)}
      {count > 1 && (
        <div className="pager">
          <button
            type="button"
            aria-label="Previous page"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeft />
          </button>
          <span>
            Page {page + 1} of {count}
          </span>
          <button
            type="button"
            aria-label="Next page"
            disabled={page === count - 1}
            onClick={() => setPage(page + 1)}
          >
            <ChevronRight />
          </button>
        </div>
      )}
    </>
  );
}

function Ledger({
  log,
  initialId,
  back,
}: {
  log: Entry[];
  initialId: number;
  back: (entry?: Entry) => void;
}) {
  const limit = 2;
  const clampId = (target: number) =>
    log.length ? Math.max(0, Math.min(target, log.length - 1)) : -1;
  const pageForId = (targetId: number) =>
    targetId >= 0 ? Math.floor((log.length - 1 - targetId) / limit) : 0;

  const startId = clampId(initialId);
  const [id, setId] = useState(startId);
  const [page, setPage] = useState(pageForId(startId));

  useEffect(() => {
    const nextId = clampId(initialId);
    setId(nextId);
    setPage(pageForId(nextId));
  }, [initialId, log.length]);

  const entry = id >= 0 ? log[id] : undefined;
  const remaining = entry
    ? Math.max(0, care[entry.index].cost - entry.funded)
    : 0;

  const handlePageChange = (nextPage: number) => {
    setPage(nextPage);
    const firstIdOnPage = log.length - 1 - nextPage * limit;
    if (firstIdOnPage >= 0) setId(firstIdOnPage);
  };

  return (
    <section className="spread ledger">
      <div>
        <h1>Care ledger</h1>
        <p>Simulated receipts for this tab. Reloading starts a new session.</p>
        <div className="history">
          <Pages
            limit={limit}
            page={page}
            onPageChange={handlePageChange}
            items={[...log].reverse().map((e, i) => {
              const origIdx = log.length - i - 1;
              return (
                <button
                  type="button"
                  className="historyItem"
                  aria-pressed={id === origIdx}
                  key={origIdx}
                  onClick={() => setId(origIdx)}
                >
                  <span>
                    #{origIdx + 1} / {e.caseId}
                    <small>{care[e.index].name}</small>
                  </span>
                  <b>{e.reason ? "Blocked" : rm(e.paid + e.match)}</b>
                </button>
              );
            })}
          />
        </div>
        {!entry && (
          <p>
            No contributions yet. Choose a task to see how the sponsor pool
            works.
          </p>
        )}
        <button className="link" onClick={() => back(entry)}>
          <ChevronLeft />{" "}
          {entry
            ? `Back to ${entry.caseId} / ${care[entry.index].name}`
            : "Back to care"}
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
          <Pair
            name="Remaining"
            v={remaining > 0 ? rm(remaining) + " remaining" : "RM 0 (funded)"}
          />
          <Pair name="Abuse score" v={entry.risk + "/100"} />
          <p role="status">
            {entry.reason
              ? entry.reason +
                (entry.risk >= 60
                  ? ". Wait 10 seconds and try again."
                  : ". Choose RM 15, 30 or 65 on an open task.")
              : remaining === 0
                ? "Fully funded. Care is still pending."
                : `${rm(remaining)} remaining. Held for this task.`}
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
  const riskFlagged = events.filter((e) => e.riskBlocked).length;
  const invalidCount = events.filter((e) => !e.validAmount).length;
  return (
    <section className="spread">
      <div>
        <h1>Traffic guard</h1>
        <p>
          Test 24 attempts against the exact ledger approval rules without
          spending from the pool.
        </p>
        <div className="choices guardChoices">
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
          Shared ledger rules: only RM 15, 30 or 65 are valid, and risk scores
          at 60+ block (4 attempts in 3s = 80; 4 identical amounts = 60; 3 gifts
          under RM 5 in 10s = 65; cap 100).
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
            <Pair
              name="Triggers"
              v={`Risk ${riskFlagged} / Invalid amount ${invalidCount}`}
            />
            <div
              className="traffic"
              role="img"
              aria-label={blocked + " blocked of 24"}
            >
              {events.map((e) => (
                <span
                  key={e.at}
                  className={e.blocked ? "blocked" : "allowed"}
                  title={`${e.at / 1000}s / ${rm(e.amount)} — ${e.allowed ? "Allow" : e.reason} (risk ${e.risk})`}
                />
              ))}
            </div>
            <div className="trafficLegend" aria-hidden="true">
              <span>
                <i className="swatch allowed" /> Allowed
              </span>
              <span>
                <i className="swatch blocked" /> Blocked
              </span>
            </div>
            <div className="audit">
              <Pages
                key={run}
                limit={4}
                items={events.map((e) => (
                  <Pair
                    key={e.at}
                    name={e.at / 1000 + "s / " + rm(e.amount)}
                    v={(e.allowed ? "Allow" : e.reason) + " / " + e.risk}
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

function Costs({ openNotices }: { openNotices: () => void }) {
  const [level, set] = useState(1);
  const r = report.economics[level];
  const capped = r.match < r.gifts * r.matchedShare;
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
        <Pair name="Mean gift" v={rm(r.gift)} />
        <small className="mixNote">
          Button mix ({r.donors} donors): {r.mix}
        </small>
        <Pair
          name="Effective match"
          v={
            capped
              ? `${(r.effectiveShare * 100).toFixed(2)}% (${pct(r.matchedShare)} pre-cap)`
              : pct(r.effectiveShare)
          }
        />
        <Pair name="Sponsor cap" v={rm(pool)} />
        <p>
          Static preview with local scoring costs USD 0.00 within free limits.
          Conversion assumptions need a live pilot A/B test.{" "}
          <button type="button" className="inline" onClick={openNotices}>
            Third-party &amp; font licenses
          </button>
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
          3% + RM 1 per gift; free sponsor settlement. RM 90 (~USD 20 at
          RM 4.40/USD) for 1,000 MAU (~15k API req/mo, &lt;1 GB DB): serverless
          API tier USD 10 (RM 45), managed Postgres starter USD 7 (RM 30),
          1 GB logs/uptime alerts USD 3.50 (RM 15).
        </p>
        <small>Excludes labour, taxes, disputes and compliance.</small>
      </article>
    </section>
  );
}

function NoticesModal({
  text,
  loading,
  error,
  close,
}: {
  text: string;
  loading: boolean;
  error: string;
  close: () => void;
}) {
  return (
    <div
      className="modalBackdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notices-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modalCard">
        <div className="modalHead">
          <h2 id="notices-title">Third-party &amp; font notices</h2>
          <button type="button" aria-label="Close notices" onClick={close}>
            <X />
          </button>
        </div>
        <div className="modalSub">
          <small>
            Bundled offline inside this build for React, React DOM, scheduler,
            Lucide/Feather and SIL OFL 1.1 fonts.
          </small>
          <a
            className="inline"
            href="./THIRD_PARTY_NOTICES.txt"
            target="_blank"
            rel="noopener noreferrer"
          >
            Open raw text file
          </a>
        </div>
        {loading ? (
          <p>Loading notices...</p>
        ) : error ? (
          <p role="alert">{error}</p>
        ) : (
          <pre className="noticesText">{text}</pre>
        )}
      </div>
    </div>
  );
}

function App() {
  const [page, go] = useState(0);
  const [cases, setCases] = useState(library);
  const [cursor, position] = useState(0);
  const [index, task] = useState(0);
  const [amount, gift] = useState(15);
  const [log, setLog] = useState<Entry[]>([]);
  const [ledgerFocus, setLedgerFocus] = useState(-1);
  const [swState, setSwState] = useState<"ready" | "installing" | "online">(
    "online",
  );
  const [noticesOpen, setNoticesOpen] = useState(false);
  const [noticesText, setNoticesText] = useState("");
  const [noticesLoading, setNoticesLoading] = useState(false);
  const [noticesError, setNoticesError] = useState("");

  useEffect(() => {
    if (
      !import.meta.env.PROD ||
      !("serviceWorker" in navigator) ||
      window.top !== window
    ) {
      setSwState("online");
      return;
    }
    let mounted = true;
    setSwState(navigator.serviceWorker.controller ? "ready" : "installing");
    navigator.serviceWorker
      .register("./sw.js")
      .then((reg) => {
        if (!mounted) return;
        if (reg.active || navigator.serviceWorker.controller) {
          setSwState("ready");
        }
        const worker = reg.installing || reg.waiting;
        if (worker) {
          worker.addEventListener("statechange", () => {
            if (mounted && worker.state === "activated") setSwState("ready");
          });
        }
      })
      .catch(() => {
        if (mounted) setSwState("online");
      });
    return () => {
      mounted = false;
    };
  }, []);

  const openNotices = () => {
    setNoticesOpen(true);
    if (noticesText || noticesLoading) return;
    setNoticesLoading(true);
    setNoticesError("");
    fetch("./THIRD_PARTY_NOTICES.txt")
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((t) => setNoticesText(t))
      .catch(() =>
        setNoticesError(
          "Could not load THIRD_PARTY_NOTICES.txt. Run a production build to bundle notices.",
        ),
      )
      .finally(() => setNoticesLoading(false));
  };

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
  const statusInfo = matchCopy(q);
  const displayBreed = formatBreed(p.Breed1);

  function sponsor() {
    const entry = record(log, current.id, p, index, { at: Date.now(), amount });
    const nextLog = [...log, entry];
    setLog(nextLog);
    setLedgerFocus(nextLog.length - 1);
    go(3);
  }

  function openFundedReceipt() {
    setLedgerFocus(findTaskReceiptIndex(log, current.id, index));
    go(3);
  }

  function backFromLedger(entry?: Entry) {
    if (entry) {
      const targetIdx = cases.findIndex((c) => c.id === entry.caseId);
      if (targetIdx >= 0) position(targetIdx);
      if (entry.index >= 0 && entry.index < care.length) task(entry.index);
    }
    go(0);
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
                onClick={() => {
                  if (i === 3) setLedgerFocus(log.length - 1);
                  go(i);
                }}
              >
                <Icon />
                {name}
              </button>
            );
          })}
        </nav>
        <div className="headerMeta">
          <span
            className={"swBadge " + swState}
            title={
              swState === "ready"
                ? "Service worker active; app works offline."
                : swState === "installing"
                  ? "Preparing offline cache."
                  : "Offline cache requires a secure production context."
            }
          >
            {swState === "ready" ? <CircleCheck /> : <Wifi />}
            {swState === "ready"
              ? "Offline ready"
              : swState === "installing"
                ? "Caching"
                : "Online only"}
          </span>
          <span className="sandbox">
            <Leaf /> Sandbox
          </span>
        </div>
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
                  {current.id} /{" "}
                  {current.picture ? "Local photo" : "Illustration"}
                </span>
              </div>
              <div className="caption">
                <div>
                  <h2 className={displayBreed.length > 16 ? "longName" : ""}>
                    {displayBreed}
                  </h2>
                  <small>
                    {p.Gender} {p.Type.toLowerCase()}, {p.Age} months
                  </small>
                  <small className="mobileCaption">
                    {current.id} /{" "}
                    {current.picture ? "Local photo" : "Illustration"}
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
              <div className="offerHead">
                <h1>Sponsor a care task</h1>
                <span className={"matchBadge " + statusInfo.tone}>
                  {statusInfo.badge}
                </span>
              </div>
              <p className="intro">{statusInfo.text}</p>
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
                    <button className="primary" onClick={openFundedReceipt}>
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
        {page === 1 && (
          <Editor
            profile={p}
            currentPicture={current.picture}
            save={save}
          />
        )}
        {page === 2 && <Photos current={current} save={save} />}
        {page === 3 && (
          <Ledger log={log} initialId={ledgerFocus} back={backFromLedger} />
        )}
        {page === 4 && <Guard />}
        {page === 5 && <Costs openNotices={openNotices} />}
      </main>
      <footer>
        <span>
          <Leaf /> Historical PetFinder.my data / 11,537 records
        </span>
        <div className="footerActions">
          <button className="link" onClick={() => go(1)}>
            <Plus /> New profile
          </button>
          <button className="link" onClick={openNotices}>
            <FileText /> Licenses
          </button>
        </div>
        <span>
          <ArrowLeftRight /> Simulated funding only
        </span>
      </footer>
      {noticesOpen && (
        <NoticesModal
          text={noticesText}
          loading={noticesLoading}
          error={noticesError}
          close={() => setNoticesOpen(false)}
        />
      )}
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
