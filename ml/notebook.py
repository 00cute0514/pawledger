"""Create an executable, self-contained notebook and run all its Python cells."""
from pathlib import Path
from contextlib import redirect_stdout
from io import StringIO
import json

source = Path("ml/pipeline.py").read_text(encoding="utf-8").split('if __name__ == "__main__":')[0]
_, modeling, outputs = source.split("# %%")
cells = []


def add(kind, text):
    cells.append(dict(id=f"paw-{len(cells)}", cell_type=kind, metadata={},
                      source=text.strip().splitlines(keepends=True)))


def md(text):
    add("markdown", text)


def code(text):
    add("code", text)


md("""# PawLedger | Who gets the next matching ringgit?
A donor can fund a specific care task. A simulated local sponsor reserves its limited match for profiles with high estimated non-adoption risk. No payment is taken.

This notebook trains the actual browser ensemble. Run all cells on CPU with Internet enabled to fetch the [public CSV](https://storage.googleapis.com/cloud-samples-data/ai-platform-unified/datasets/tabular/petfinder-tabular-classification.csv) from Google or attach it unchanged as petfinder_gcp_public.csv. The checksum locks the cohort. No requests go to the live adoption platform. Data credit goes to PetFinder.my and Google's public samples. The binary outcome is Adopted = Yes. No shelter dates, costs, donation outcomes or identities appear here.

## Design
Use five shuffled stratified outer folds. Each trains a fresh one-hot vocabulary, numeric scaling for logistic regression, and 85 trees. Three inner folds generate margins for a two-parameter sigmoid without exposing outer test labels. The inner encoder uses the outer training vocabulary without labels. Identical inputs may be different animals. Keep every row, then repeat validation grouping identical feature tuples, including during inner splits. Without rescuer IDs or dates we cannot measure generalization across shelters or time.""")
code(modeling)
md("""## Separate auxiliary tasks and export
Attach extracted competition datasets in directories named petfinder-adoption-prediction and petfinder-pawpularity-score, or set ADOPTION_CSV and PAW_CSV. These independent numeric-feature checks predict speed class below 4 and Pawpularity from photo metadata respectively. Breed codes there are numeric proxies. The latter does not train on pixels. Never mix those labels with the public cohort.

Export the tree splits, training vocabulary, sigmoid, risk cutoff and the exact IEEE-754 raw tree margin threshold (`marginThreshold`, 25th percentile of raw margins, equivalent to the 75th non-adoption risk percentile because the Platt slope is positive). Checking `raw_margin <= marginThreshold` avoids cross-runtime `exp()` rounding drift on boundary ties. The reference profiles are illustrative historical inputs, not live cases. The parity file checks native Python scores and boundary eligibility against browser math.""")
code(outputs)
code("""output = Path(os.environ["PAW_OUT"]) if os.getenv("PAW_OUT") else (Path("src/ml") if Path("src/ml").is_dir() else Path("pawledger"))
report = run(output)
print(report["optional"])""")
md("""## Out-of-fold predictions
Report pooled ROC area, average precision (stepwise PR area), mean squared probability error and expected calibration error in ten equal-width bins. Positive prevalence is high, so a constant already earns strong AP. The hard majority always says yes. The prior predicts each training prevalence. Compare both, especially for probability metrics.""")
code("""for name in ["metrics","folds","grouped"]:
    print(name)
    table = pd.DataFrame(report[name])
    print((table if name == "folds" else table.T).round(5).to_string())""")
md("""Calibration changes pooling across folds. Here Brier and ECE improve slightly over raw trees while discrimination changes little. Fold ECE exceeds pooled ECE because bin residuals can cancel. This is no evidence of an improvement on future cohorts. A constant can have near-zero pooled ECE and no ranking power.

## Permutation and errors
Shuffle one original feature at a time within each validation fold. Move one-hot columns together. Report mean ROC area loss over five folds. Correlated features can hide or inflate relevance. Error is the fraction wrong at 0.50, independent of the match threshold.""")
code("""print(pd.Series(report["permutation"]).round(5).to_string())
print(pd.DataFrame(report["groups"]).round(4).to_string(index=False))""")
md("""## A funding decision under uncertainty

For each outer split, take the 75th percentile of the fitted training risks and apply it to held-out cases. Count historical non-adoptions among selected profiles. The allocation rate can differ from 25% when there are ties or distribution shifts.""")
code("""matched = sum(f["matches"] for f in report["folds"])
missed = sum(f["missed_adoptions"] for f in report["folds"])
_, outcome = load_public()
print("Flagged, non-adoptions, precision, recall, lift", matched, missed, round(missed/matched, 4),
      round(missed/sum(1-outcome), 4), round((missed/matched)/(1-outcome.mean()), 4))""")
md("""### Read the differences with care
The first exported case is row 1168 (zero-based). Compare one edit at a time, keeping every other field fixed. A negative association can reflect care given to long-stay animals. Never withhold clinical care based on these estimates. Counts may change after a listing goes live. This is retrospective association, not baseline prognosis.

There are no days in the label. Under an explicit planning assumption that adopted and other cases differ by 30 occupied days, a probability difference d corresponds to 30d *hypothetical* days freed. No causal effect or duration is identified.""")
code("""cases = json.loads((output / "parity.json").read_text(encoding="utf-8"))
prob = np.array(cases["expected"]).reshape(5, -1)[:,0]
delta = prob-prob[0]
print(pd.DataFrame(dict(probability=prob, points=100*delta, scenarioDays=30*delta),
                   index=["Observed fields","Vaccinated","Sterilized","Five photos","Fee waived"]).round(4))""")
md("""## Monthly sensitivity for 1,000 active visitors
One gift per converter, at 1%, 4% or 8%, drawn from the RM 15, RM 30 and RM 65 gift buttons to reach mean gifts of RM 15, RM 30 and RM 45. Sponsors target 15%, 25% or 40% pre-cap matched volume, capped at RM 500 (so Optimistic has an effective matched share of 500/3,600 = 13.89%). Charge the project 3% plus RM 1 per individual payment and RM 90 fixed cloud allowance (RM 45 serverless API, RM 30 managed Postgres, RM 15 logging/monitoring). Assume fee-free sponsor settlement. Static educational hosting and browser inference add USD 0 within free limits. All scenarios are assumptions, excluding labour, tax, disputes and compliance. The sandbox collects zero.""")
code("""print(pd.DataFrame(report["economics"], index=["Conservative","Base","Optimistic"]).to_string())""")
md("""## Before a live pilot
Audit access across species, age and breed, allow clinical overrides and require verified partners. Measure incremental net funds using randomized exposure to matching within risk bands. Track refunds, suspicious blocks and displaced gifts. Stop when a subgroup loses access or net proceeds fall. A live service needs authenticated transactions, idempotent settlement, reconciled invoices and an independent dispute process.""")
scope = {"__name__": "pawledger_notebook"}
count = 0
for cell in cells:
    if cell["cell_type"] == "code":
        count += 1
        stdout = StringIO()
        with redirect_stdout(stdout):
            exec(compile("".join(cell["source"]), cell["id"], "exec"), scope)
        cell.update(execution_count=count, outputs=[])
        if stdout.getvalue():
            cell["outputs"].append(dict(output_type="stream", name="stdout",
                                        text=stdout.getvalue().splitlines(keepends=True)))
            print(stdout.getvalue())
doc = dict(nbformat=4, nbformat_minor=5, cells=cells,
           metadata=dict(kernelspec=dict(name="python3", display_name="Python 3", language="python")))
Path("notebook/petfinder_ai_fur_good.ipynb").write_text(
    json.dumps(doc, indent=1) + "\n", encoding="utf-8", newline="\n"
)
print(count, "code cells executed")
