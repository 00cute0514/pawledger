"""Rebuild the browser model and evidence on CPU. Notebook cells come from this file."""
# %%
import hashlib
import io
import json
import os
import time
import urllib.request
from pathlib import Path

import lightgbm as lgb
import numpy as np
import pandas as pd
from scipy.special import expit
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import average_precision_score, brier_score_loss, roc_auc_score, mean_absolute_error
from sklearn.model_selection import KFold, StratifiedGroupKFold, StratifiedKFold
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from threadpoolctl import threadpool_limits

SEED = 731
URL = "https://storage.googleapis.com/cloud-samples-data/ai-platform-unified/datasets/tabular/petfinder-tabular-classification.csv"
CSV_DIGEST = "449c7aea0f1836b2328c279fd6372195c700fda12011b7ead01b3e0f76b6ac91"
NUM = ["Age", "Fee", "PhotoAmt"]
CAT = ["Type", "Breed1", "Gender", "Color1", "Color2", "MaturitySize",
       "FurLength", "Vaccinated", "Sterilized", "Health"]


def write_json(path, value, indent=None):
    text = json.dumps(value, indent=indent, allow_nan=False,
                      separators=None if indent is not None else (",", ":"))
    path.write_text(text + "\n", encoding="utf-8", newline="\n")


def load_public():
    candidates = [Path(os.getenv("PET_CSV", "petfinder_gcp_public.csv"))]
    candidates += [base / "data/petfinder_gcp_public.csv" for base in
                   [Path.cwd(), Path(".."), Path("../..")]]
    candidates += sorted(Path("/kaggle/input").glob("**/petfinder_gcp_public.csv"))
    local = next((p for p in candidates if p.is_file()), None)
    raw = local.read_bytes() if local else urllib.request.urlopen(URL, timeout=30).read()
    if hashlib.sha256(raw).hexdigest() != CSV_DIGEST:
        raise ValueError("Public cohort checksum mismatch. Use the original Google CSV.")
    data = pd.read_csv(io.BytesIO(raw))
    assert len(data) == 11537 and not data.isna().any().any()
    assert set(data.Adopted) == {"Yes", "No"}
    return data[NUM + CAT], data.Adopted.eq("Yes").astype(int).to_numpy()


def scores(y, p):
    bins = np.minimum((p * 10).astype(int), 9)
    gap = np.bincount(bins, weights=y-p)
    return dict(AUC=roc_auc_score(y, p), AP=average_precision_score(y, p),
                Brier=brier_score_loss(y, p), ECE=np.abs(gap).sum()/len(y))


def boosting(x, y, regression=False):
    return lgb.train(dict(objective="regression" if regression else "binary", num_leaves=12,
                          learning_rate=0.065, min_data_in_leaf=45, lambda_l2=3,
                          device_type="cpu", num_threads=2, deterministic=True, force_col_wise=True,
                          seed=SEED, verbosity=-1), lgb.Dataset(x, label=y), num_boost_round=85)


def fit(x, y, groups=None):
    inner = StratifiedGroupKFold if groups is not None else StratifiedKFold
    z = np.empty(len(x))
    for a, b in inner(3, shuffle=True, random_state=SEED).split(x, y, groups):
        z[b] = boosting(x[a], y[a]).predict(x[b], raw_score=True, num_threads=2)
    platt = LogisticRegression(C=1e4).fit(z[:, None], y)
    return boosting(x, y), float(platt.coef_[0, 0]), float(platt.intercept_[0])


def predict(model, x):
    tree, slope, offset = model
    raw = tree.predict(x, raw_score=True, num_threads=2)
    return expit(raw), expit(raw*slope + offset)


def matrix(frame, enc):
    return np.column_stack((frame[NUM].to_numpy(float), enc.transform(frame[CAT])))


def evaluate(frame, y, groups=None):
    splitter = StratifiedGroupKFold if groups is not None else StratifiedKFold
    oof = {key: np.full(len(y), np.nan) for key in ("Majority", "Prior", "Logistic", "GBDT", "Platt")}
    rng = np.random.default_rng(SEED)
    drops, folds = [], []
    for a, b in splitter(5, shuffle=True, random_state=SEED).split(frame, y, groups):
        if groups is not None:
            assert not set(groups[a]).intersection(groups[b])
        assert np.isnan(oof["Platt"][b]).all()
        enc = OneHotEncoder(handle_unknown="ignore", sparse_output=False).fit(frame.iloc[a][CAT])
        x, test = matrix(frame.iloc[a], enc), matrix(frame.iloc[b], enc)
        oof["Majority"][b] = float(y[a].mean() >= .5)
        oof["Prior"][b] = y[a].mean()
        scale = StandardScaler().fit(x[:, :3])
        def scaled(data):
            return np.column_stack((scale.transform(data[:, :3]), data[:, 3:]))
        lr = LogisticRegression(max_iter=800).fit(scaled(x), y[a])
        oof["Logistic"][b] = lr.predict_proba(scaled(test))[:, 1]
        model = fit(x, y[a], None if groups is None else groups[a])
        oof["GBDT"][b], oof["Platt"][b] = predict(model, test)
        cut = np.quantile(1 - predict(model, x)[1], .75)
        allocated = 1-oof["Platt"][b] >= cut
        folds.append(dict(n=len(b), matches=int(allocated.sum()),
                          missed_adoptions=int((1-y[b][allocated]).sum()),
                          **scores(y[b], oof["Platt"][b])))
        if groups is None:
            sizes = [1]*3 + list(map(len, enc.categories_))
            start, change = 0, {}
            for col, size in zip(NUM+CAT, sizes):
                shuffled = test.copy()
                block = slice(start, start+size)
                shuffled[:, block] = test[rng.permutation(len(b)), block]
                change[col] = folds[-1]["AUC"] - roc_auc_score(y[b], predict(model, shuffled)[1])
                start += size
            drops.append(change)
    assert all(np.isfinite(p).all() for p in oof.values())
    return ({k: scores(y, p) for k, p in oof.items()}, oof["Platt"], folds,
            pd.DataFrame(drops).mean().sort_values(ascending=False).to_dict())


def slices(df, y, p):
    breed = df.Breed1.where(df.Breed1.isin(df.Breed1.value_counts().head(6).index), "Remaining")
    axes = dict(species=df.Type, age=pd.cut(df.Age, [-1,5,12,60,999]), breed=breed,
                photos=pd.cut(df.PhotoAmt, [-1,1,4,30]), vaccine=df.Vaccinated, fixed=df.Sterilized)
    rows = []
    for axis, labels in axes.items():
        for name, ids in df.groupby(labels, observed=True).groups.items():
            yy, pp = y[ids], p[ids]
            rows.append(dict(group=f"{axis} / {name}", n=len(ids), observed=yy.mean(),
                             predicted=pp.mean(), error=((pp >= .5) != yy).mean(),
                             Brier=brier_score_loss(yy, pp)))
    return rows

# %%
def optional_sources():
    result = {}
    for slug, env, target in [("petfinder-adoption-prediction", "ADOPTION_CSV", "AdoptionSpeed"),
                              ("petfinder-pawpularity-score", "PAW_CSV", "Pawpularity")]:
        candidates = [Path(os.environ[env])] if os.getenv(env) else []
        for root in [Path("/kaggle/input"), Path("/kaggle/input/competitions"), Path("."),
                     Path("data"), Path("../data"), Path("../../data")]:
            candidates.extend([root/slug/"train.csv", root/slug/"train/train.csv"])
        path = next((p for p in candidates if p.is_file()), None)
        if not path:
            if os.getenv(env):
                raise FileNotFoundError(f"Check {env}")
            result[slug] = "No file attached"
            continue
        df = pd.read_csv(path)
        y = df[target].to_numpy()
        if not np.isfinite(y).all():
            raise ValueError("Incomplete target")
        regression = target == "Pawpularity"
        if not regression:
            y = (y < 4).astype(int)
        features = df.drop(columns=[target, "Id", "PetID", "RescuerID", "Name", "Description"],
                           errors="ignore").select_dtypes("number")
        x = features.to_numpy(float)
        splitter = KFold if regression else StratifiedKFold
        pred = np.empty(len(y))
        for a, b in splitter(5, shuffle=True, random_state=SEED).split(x, y):
            pred[b] = boosting(x[a], y[a], regression).predict(x[b], num_threads=2)
        metric = {"MAE": mean_absolute_error(y, pred)} if regression else scores(y, pred)
        result[slug] = dict(n=len(y), features=len(features.columns), **metric)
    return result


def budget(rate, gift, share, cap=500, mix=""):
    donors = round(1000*rate)
    gifts = donors*gift
    match = min(cap, gifts*share)
    effective_share = round(match / gifts, 6) if gifts else 0.0
    fees = .03*gifts + donors
    return dict(donors=donors, gift=gift, matchedShare=share, effectiveShare=effective_share,
                mix=mix, gifts=gifts, match=match, gross=gifts+match, fees=fees, cloud=90,
                net=gifts+match-fees-90)


def compact(node):
    if "leaf_value" in node:
        return node["leaf_value"]
    assert node["decision_type"] == "<=" and node["missing_type"] != "Zero"
    return [node["split_feature"], node["threshold"], compact(node["left_child"]),
            compact(node["right_child"])]


def eval_trees(trees, x):
    margins = np.zeros(len(x), dtype=np.float64)
    for row_idx in range(len(x)):
        row = x[row_idx]
        total = 0.0
        for node in trees:
            while isinstance(node, list):
                node = node[2] if row[node[0]] <= node[1] else node[3]
            total += node
        margins[row_idx] = total
    return margins


def breed_species_map(df):
    ct = pd.crosstab(df["Breed1"], df["Type"])
    mapping = {}
    for breed, counts in ct.iterrows():
        if breed in ("0", "Mixed Breed"):
            continue
        cat_n = int(counts.get("Cat", 0))
        dog_n = int(counts.get("Dog", 0))
        mapping[str(breed)] = "Cat" if cat_n > dog_n else "Dog"
    return mapping


def export(df, y, path):
    enc = OneHotEncoder(handle_unknown="ignore", sparse_output=False).fit(df[CAT])
    x = matrix(df, enc)
    model = fit(x, y)
    tree, slope, offset = model
    assert slope > 0, "Expected positive Platt slope for monotone margin cutoff"
    trees = [compact(t["tree_structure"]) for t in tree.dump_model()["tree_info"]]
    raw = eval_trees(trees, x)
    lgb_raw = tree.predict(x, raw_score=True, num_threads=2)
    assert np.array_equal(raw, lgb_raw), "Exported trees must match LightGBM raw margins bit-for-bit"
    p = expit(raw * slope + offset)
    margin_threshold = float(np.quantile(raw, .25))
    threshold = float(np.quantile(1 - p, .75))
    eligible = raw <= margin_threshold
    assert np.array_equal(eligible, 1 - p >= threshold)
    print("Matching cut, eligible, share", threshold, eligible.sum(), eligible.mean())
    examples = [1168, 0, 4180, 7707]
    print("Reference rows (zero based)", list(zip(examples, p[examples].tolist())))
    payload = dict(numeric=NUM, categories=dict(zip(CAT, [v.tolist() for v in enc.categories_])),
                   breedSpecies=breed_species_map(df),
                   trees=trees, slope=slope, offset=offset,
                   threshold=threshold, marginThreshold=margin_threshold,
                   rows=examples, profiles=df.iloc[examples].to_dict("records"))
    order = np.argsort(raw, kind="mergesort")
    tie_pos = int(np.searchsorted(raw[order], margin_threshold, side="right")) - 1
    boundary_rows = [int(order[tie_pos - 1]), int(order[tie_pos]), int(order[tie_pos + 1])]
    eligible_bits = "".join("1" if flag else "0" for flag in eligible)
    eligible_digest = hashlib.sha256(eligible_bits.encode("ascii")).hexdigest()
    boundary = dict(
        rows=boundary_rows,
        inputs=df.iloc[boundary_rows].to_dict("records"),
        margins=raw[boundary_rows].tolist(),
        expected=p[boundary_rows].tolist(),
        eligible=eligible[boundary_rows].tolist(),
        cohortTotal=len(df),
        eligibleCount=int(eligible.sum()),
        eligibleBitsSha256=eligible_digest,
    )
    rng = np.random.default_rng(SEED)
    probe = pd.concat([df.iloc[examples], df.iloc[rng.choice(len(df), 256, replace=False)]],
                      ignore_index=True)
    cases = pd.concat([probe] + [probe.assign(**{k:v}) for k,v in
                              [("Vaccinated","Yes"),("Sterilized","Yes"),("PhotoAmt",5),("Fee",0)]])
    reference = predict(model, matrix(cases, enc))[1]
    for name, value in [("trained_model", payload),
                        ("parity", dict(inputs=probe.to_dict("records"),
                                        expected=reference.tolist(),
                                        boundary=boundary))]:
        write_json(path / (name + ".json"), value)
    return model, enc


def run(out):
    t0 = time.perf_counter()
    out.mkdir(parents=True, exist_ok=True)
    with threadpool_limits(limits=1, user_api="blas"):
        df, y = load_public()
        groups = pd.util.hash_pandas_object(df, index=False).to_numpy()
        print("Records, positives, unique profiles", len(y), y.sum(), len(set(groups)))
        metrics, p, folds, importance = evaluate(df, y)
        grouped = evaluate(df, y, groups)[0]
        report = dict(metrics=metrics, folds=folds, grouped=grouped, permutation=importance,
                      groups=slices(df, y, p), optional=optional_sources(),
                      economics=[
                          budget(.01, 15, .15, mix="10 x RM 15"),
                          budget(.04, 30, .25, mix="14 x RM 15 + 20 x RM 30 + 6 x RM 65"),
                          budget(.08, 45, .40, mix="18 x RM 15 + 20 x RM 30 + 42 x RM 65"),
                      ])
        export(df, y, out)
        write_json(out / "report.json", report, indent=2)
    print("CPU pipeline elapsed seconds", round(time.perf_counter()-t0, 3))
    return report


if __name__ == "__main__":
    run(Path("src/ml"))
