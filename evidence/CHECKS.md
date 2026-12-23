# PawLedger verification

All results below concern a local, CPU-only run. No payment, live deployment, competition submission or publication took place.

## Model and decision

| Check | Observed result |
| --- | --- |
| Public input | 11,537 rows, 10,109 distinct input profiles and 8,457 positive labels |
| SHA-256 | 449c7aea0f1836b2328c279fd6372195c700fda12011b7ead01b3e0f76b6ac91 |
| Training | 9.412 seconds for the saved notebook pipeline with local input and two LightGBM threads. Excludes imports and package installation. |
| Saved notebook | All 8 Python cells executed. Fresh replays including imports took 11.344 and 15.300 seconds. All three JSON files matched byte for byte. |
| Five outer folds | Held-out counts 2,308, 2,308, 2,307, 2,307 and 2,307. Every row scored once. |
| Main model | ROC AUC 0.764392, AP 0.892065, Brier 0.161435, ECE 0.009815 |
| Grouped repeat | ROC AUC 0.762574, AP 0.891426, Brier 0.162163, ECE 0.008479 |
| Held-out match rule | 1,545 historical non-adoptions among 2,850 flagged cases. Precision 54.21%, recall 50.16%, prevalence ratio 2.0306. |
| Final matching pool | Inclusive threshold 0.401956609 on non-adoption risk. 2,885 of 11,537 training records qualify. Each outer fold uses its own threshold. |
| Python against TypeScript | 1,300 comparisons, maximum absolute difference 2.220446049250313e-16. Inputs cover the four displayed rows, 256 seeded samples and four individual edits to each. |
| Scoring time | Five warmed runs of 1,300 scores in ego-browser. Median batch 5.7 ms, range 5.1 to 6.8 ms. Median mean per score 0.00438 ms. Excludes rendering, I/O and image decoding. |
| Test commands | Python pytest 5 passed, Vitest 9 passed. TypeScript and Vite production build passed. |

The [notebook](../notebook/petfinder_ai_fur_good.ipynb) shows all baselines, including the difference between a hard majority and training prevalence. See the [full report](../src/ml/report.json) for fold results, subgroup errors and feature permutation. The [timing runs](timing.json) use the same scoring source bundled with [the timing test](../tests/timing.ts). Each batch checks its predictions against native Python. The measurement supports sub-millisecond average scoring on this system only.

## Browser checks

The matrix ran on the production output in a dedicated ego-browser space. The browser bypassed service workers and HTTP cache for these online checks. [Machine-readable results](browser.json) contain 80 states across the root and project prefix with 48 network responses. There were zero console errors, uncaught page exceptions, HTTP failures or failed resource loads. Document and main panel overflow were computed separately as scroll size minus client size. No monitored control exceeded its width.

| Size | Horizontal and vertical excess |
| --- | --- |
| 1440 × 900 | 0 px and 0 px on both paths |
| 1280 × 720 | 0 px and 0 px on both paths |
| 390 × 844 | 0 px and 0 px on both paths |

The [test](../tests/verify.mjs) checks partial and full funding, a rejected negative age, custom scoring, regular and burst traffic, all three budgets, invalid file rejection, image processing and the longest breed name. The upload fixture is the 1536 × 1024 illustration. Its second photo count moves the reference prediction from 27.3% to 31.9%. The photo clinic does not classify animal identity. No accuracy claim is made for the six coaching heuristics.

The first mobile pass found excess heights of 233, 97, 48 and 38 px for the editor, clinic, costs and guard respectively. Separating comparison from mobile editing and adjusting layout resolved them. A later 8 px excess on the longest breed led to fixed arrow widths and a compact long title. Both transaction and traffic logs use pages. No page content is hidden to force a passing measurement.

The iframe test wrapper initially requested an absent favicon. Giving it the app icon resolved that separate 404. [Offline evidence](offline.json) records the final build after activating the updated worker, disabling the network, reloading and opening Profile on both paths. An iframe also rendered the sponsor view. A prior worker remained active until its controlled document closed. The isolated space closed with no tabs retained.

Eleven [screenshots](screens) produced 16 native tiles at a maximum side of 900 pixels with 32 pixels of requested overlap. All were inspected at native resolution. Changed tiles were inspected again after layout fixes. Unchanged tiles matched pixel for pixel. The original portrait received four more native tile checks. The mobile replacement action moved beside the photo to leave the subject visible.

## Release limits

The threat model covers routine user input, overspending, rapid requests and session mistakes. Browser-only controls are bypassable. They cannot secure a real transaction. The model does not estimate causal uplift, shelter duration or donation conversion. Prices, stay gaps and budgets are assumptions.

The two optional competition training files were absent. Their real-data runs remain unverified. The public sample was verified against Google's hosted bytes. Kaggle execution and publication are untested. The writeup has 1,150 whitespace tokens including Markdown delimiters. The walkthrough is a script only. The [official requirements](https://www.kaggle.com/competitions/petfinder-ai-fur-good/overview) also call for a public notebook, running project, source link, cover, screenshots and YouTube walkthrough. The submission form required identity verification. No final form or separate FAQ was verified. Independent release review is pending with the parent task.
