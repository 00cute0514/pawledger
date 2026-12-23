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

Open the local URL printed by Vite. For development use `npm run dev`. Serve the contents of `dist` over HTTP. The production build uses relative asset URLs, local fonts and an embedded tree ensemble. Service workers need a secure context such as localhost or HTTPS. Load the site online once and let installation finish before disconnecting. Close all old tabs to activate an updated offline version.

A public repository could serve this educational sandbox on GitHub Pages within its [limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits). Keep live transactions and sensitive information off that site. Nothing here deploys the application.

## Try a complete session

1. On **Sponsor**, confirm the RM 15 simulated gift. Check the RM 15 match and RM 30 total. Return and fund the remaining RM 15. Read the task status in **Ledger**.
2. Switch animals with the arrows. Record numbers are one-based row positions. The Shih Tzu receives no match. The portraits illustrate the species.
3. Open **Profile** and change the age, fee or care status. On a phone, select **Compare changes**. The slider changes a hypothetical stay gap. Save a new case with **Use this profile**.
4. Choose a JPEG, PNG or WebP in **Photos**. The clinic computes six pixel checks in memory. Add a photo to create a new case with one extra photo. Old cases and receipts stay separate. A case can have up to 30 photos.
5. In **Guard**, compare regular gifts and rapid bursts. Inspect the attempt pages. The checks use a rolling window. Reloading discards these local controls and all session records.
6. In **Costs**, change the monthly conversion assumptions and inspect the projected net amount.

A visit does not create a real account, pledge, invoice, clinical record or sponsor agreement. Case edits produce a new scenario. No money follows the copy. Medical tasks require a recorded No and remain unavailable when the status is uncertain.

## Reproduce the model

Use Python 3.10 with the versions in `requirements.txt`. Run these commands at the repository root in an isolated environment.

```sh
python -m pip install -r requirements.txt
python -m pytest -q ml
python -X utf8 ml/replay.py
```

The [executed notebook](notebook/petfinder_ai_fur_good.ipynb) includes the training source. Its first run can fetch the original [public CSV](https://storage.googleapis.com/cloud-samples-data/ai-platform-unified/datasets/tabular/petfinder-tabular-classification.csv) directly from Google. For offline use, set `PET_CSV` or put the original file at `data/petfinder_gcp_public.csv` here or one level above the repository. The notebook also detects an attached CSV with this name in Kaggle input. The raw dataset is excluded from this repository.

Run `python -X utf8 ml/notebook.py` to regenerate the notebook and all exports after changing `ml/pipeline.py`. Use `python -X utf8 ml/pipeline.py` for exports alone. Both write under `src/ml`. On Kaggle the notebook writes to the working directory under `pawledger`. The replay check executes the saved cells and compares the three JSON files to their pre-run bytes. Floating point or library differences may change the bytes on other machines. Rebuild after training.

| File | Contents |
| --- | --- |
| `trained_model.json` | Training vocabulary, splits, leaf values, sigmoid, reference profiles and eligibility cutoff |
| `report.json` | Metrics, held-out matching counts, permutation losses, subgroup errors and cost assumptions |
| `parity.json` | Native predictions for 260 profiles and four edits per profile. Used only in tests. |

For optional auxiliary runs, set `ADOPTION_CSV` and `PAW_CSV` to the extracted training files. The loader also searches each named competition folder under local data and Kaggle input for `train.csv` and `train/train.csv`. The [adoption dataset](https://www.kaggle.com/competitions/petfinder-adoption-prediction/data) trains a separate binary task. The [Pawpularity dataset](https://www.kaggle.com/competitions/petfinder-pawpularity-score/data) trains a separate metadata regression. Those outcomes cannot be pooled with Adopted. Regenerate before comparing a run with extra data.

## Inspect the evidence

See [checks](evidence/CHECKS.md), [screenshots](evidence/screens), [decisions](evidence/decisions.tsv), the [writeup](writeup/kaggle_writeup.md) and the [walkthrough plan](writeup/walkthrough.md). For the regression run, build first and run `python tests/serve.py`. This loopback-only server serves the same build under both path prefixes plus an iframe wrapper. Read the installed ego-browser guide, create the isolated space named in `tests/verify.mjs` and import that module in an ego-browser Node round. The script replaces the local browser evidence. Finish the space separately after inspection.

## Sources and reuse

PetFinder.my provided the original historical data. Google hosts the sample. The [competition overview](https://www.kaggle.com/competitions/petfinder-ai-fur-good/overview) and [rules](https://www.kaggle.com/competitions/petfinder-ai-fur-good/rules) describe submission requirements. The product makes no requests to the live adoption service.

Original code uses the [MIT license](LICENSE). Written material is also available under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). External data retains its source terms. The original portrait is illustrative and independent of training. Fraunces and DM Sans use the SIL Open Font License. Lucide icons use the ISC license with applicable predecessor terms. See dependency packages for individual notices.
