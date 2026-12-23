# PawLedger

Choose a care task, see how much a sponsor will match and inspect the receipt. Every animal record is historical or entered locally. All money is simulated. The browser uses a calibrated LightGBM model to allocate a limited matching pool.

![A historical case and its matching offer](evidence/screens/sponsor-1440.png)

## Run the static application

Use a recent Node.js version supported by Vite 7. The verified build used Node.js 26.13.0 and npm 11.20.0.

```sh
npm ci --ignore-scripts
npm test -- --reporter=verbose
npm run build
npm run preview
```

Open the local URL printed by Vite. For development use `npm run dev`. Serve the contents of `dist` over HTTP. The production build uses relative asset URLs, local fonts, an optimized WebP species illustration, an embedded tree ensemble and bundled third-party notices (`dist/THIRD_PARTY_NOTICES.txt`). Service workers need a secure context such as localhost or HTTPS; the header reports whether offline caching is active. Load the site online once and let installation finish before disconnecting. Close all old tabs to activate an updated offline version.

Live educational sandbox (GitHub Pages): [https://00cute0514.github.io/pawledger/](https://00cute0514.github.io/pawledger/) (within GitHub Pages [limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits); keep live transactions and sensitive information off this educational sandbox).

2-minute video walkthrough (YouTube): [https://youtu.be/OfLlib-7nQE](https://youtu.be/OfLlib-7nQE) (`1080p 30fps`, live sandbox + executed notebook walkthrough).

## Try a complete session

1. On **Sponsor**, read the funding status badge (`1:1 Match available`, `Partial match`, `Direct completion`, `Task funded`, `Pool exhausted`, or `Direct funding`), confirm the RM 15 simulated gift, and inspect the RM 15 match, RM 30 total and RM 15 remaining in **Ledger**. Return to see `Direct completion` (RM 0 match, preserving the sponsor pool) and fund the remaining RM 15 (`Task funded`). Clicking **Funded / View ledger** opens that task's latest completed receipt and synchronizes pagination even when later blocked logs exist.
2. Switch animals with the arrows. Record numbers are one-based row positions and stay visible on desktop and mobile. The Shih Tzu receives no match. The portraits illustrate the species.
3. Open **Profile** and change the age, fee or care status. Uncoded breeds (`0`) display as `Unspecified breed (0)` without mutating raw model inputs, and species-breed mismatches trigger a warning. On a phone, select **Compare changes**. Positive deltas show `days freed`, negative deltas show `more days`, and setting the stay gap slider to `0` hides hypothetical day estimates. When saving from a case with an attached photo, choose whether to carry the photo over to the new case.
4. Choose a JPEG, PNG or WebP in **Photos**. Blank, solid-colour or fully transparent files are rejected before scoring. Accepted photos receive six pixel checks with plain-language labels in memory. Add a photo to create a new case with one extra photo (up to 30 photos).
5. In **Guard**, compare regular gifts, rapid burst, RM 1 spam and repeated amount patterns. Guard and Ledger execute the same approval function (`evaluateDecision`) covering both allowed gift amounts (RM 15, 30, 65) and rolling-window risk scores.
6. In **Costs**, inspect Conservative, Base and Optimistic plans built from realistic RM 15/30/65 button mixes, pre-cap vs effective match rates under the RM 500 cap, and the RM 90 cloud breakdown. Open **Licenses** (footer or Costs) to inspect `THIRD_PARTY_NOTICES.txt` online or offline.

A visit does not create a real account, pledge, invoice, clinical record or sponsor agreement. Case edits produce a new scenario. No money follows the copy. Medical tasks require a recorded No and remain unavailable when the status is uncertain.

## Reproduce the model

Use Python 3.10 with the versions in `requirements.txt`. Run these commands at the repository root in an isolated environment.

```sh
python -m pip install -r requirements.txt
python -m pytest -q ml
python -X utf8 ml/replay.py
```

The [executed notebook](notebook/petfinder_ai_fur_good.ipynb) includes the training source. Its first run can fetch the original [public CSV](https://storage.googleapis.com/cloud-samples-data/ai-platform-unified/datasets/tabular/petfinder-tabular-classification.csv) directly from Google. For offline use, set `PET_CSV` or put the original file at `data/petfinder_gcp_public.csv` here or one level above the repository. The notebook also detects an attached CSV with this name in Kaggle input. The raw dataset is excluded from this repository.

Run `python -X utf8 ml/notebook.py` to regenerate the notebook and all LF-normalized UTF-8 exports after changing `ml/pipeline.py`. Use `python -X utf8 ml/pipeline.py` for exports alone. Both write under `src/ml`. On Kaggle the notebook writes to the working directory under `pawledger`. The replay check (`ml/replay.py`) runs the saved cells into a temporary directory via `PAW_OUT`, compares the rebuilt JSON files byte-for-byte and SHA-256 against the shipped files, and asserts that the shipped files remain untouched. Rebuild after training.

| File | Contents |
| --- | --- |
| `trained_model.json` | Training vocabulary, breed-species map, splits, leaf values, sigmoid, risk cutoff, exact raw `marginThreshold` and reference profiles |
| `report.json` | Metrics, held-out matching counts, permutation losses, subgroup errors and cost assumptions (with button mixes and effective match rates) |
| `parity.json` | Native predictions for 260 profiles x 5 edits plus boundary tie row 4,982 (zero-based 4981), neighbors and 11,537-row eligibility SHA-256. Used only in tests. |

For optional auxiliary runs, set `ADOPTION_CSV` and `PAW_CSV` to the extracted training files. The loader also searches each named competition folder under local data and Kaggle input for `train.csv` and `train/train.csv`. The [adoption dataset](https://www.kaggle.com/competitions/petfinder-adoption-prediction/data) trains a separate binary task. The [Pawpularity dataset](https://www.kaggle.com/competitions/petfinder-pawpularity-score/data) trains a separate metadata regression. Those outcomes cannot be pooled with Adopted. Regenerate before comparing a run with extra data.

## Inspect the evidence

See [checks](evidence/CHECKS.md), [screenshots](evidence/screens), [decisions](evidence/decisions.tsv), the [writeup](writeup/kaggle_writeup.md), the [16:9 cover](writeup/cover_16x9.png) and the [walkthrough plan](writeup/walkthrough.md). For the regression run, build first and run `python tests/serve.py`. This loopback-only server serves the same build under both `/` and `/pawledger/` plus an iframe wrapper. Read the installed ego-browser guide, create the isolated space named in `tests/verify.mjs` and import that module in an ego-browser Node round. Finish the space separately after inspection.

## Sources and reuse

PetFinder.my provided the original historical data. Google hosts the sample. The [competition overview](https://www.kaggle.com/competitions/petfinder-ai-fur-good/overview) and [rules](https://www.kaggle.com/competitions/petfinder-ai-fur-good/rules) describe submission requirements. The product makes no requests to the live adoption service.

Original code uses the [MIT license](LICENSE). Written material is also available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). External data retains its source terms. The original portrait is illustrative and independent of training. Production builds bundle full copyright notices and license texts for React, React DOM, React Scheduler, Lucide/Feather and the SIL OFL 1.1 Fraunces and DM Sans fonts in `dist/THIRD_PARTY_NOTICES.txt` (readable inside the app online and offline).
