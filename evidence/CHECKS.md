# PawLedger verification

All results below concern a local, CPU-only run. No payment, live deployment, competition submission or publication took place.

## Model and decision

| Check | Observed result |
| --- | --- |
| Public input | 11,537 rows, 10,109 distinct input profiles and 8,457 positive labels |
| SHA-256 | 449c7aea0f1836b2328c279fd6372195c700fda12011b7ead01b3e0f76b6ac91 |
| Training | 9.018 seconds for the saved notebook pipeline with local input and two LightGBM threads. Excludes imports and package installation. |
| Saved notebook replay | All 8 Python cells replayed into an isolated temp directory (`PAW_OUT`). All 3 LF-normalized UTF-8 JSON artifacts matched byte-for-byte and SHA-256 with shipped files untouched (verified on a clean Windows `git archive` extraction on first run). |
| Five outer folds | Held-out counts 2,308, 2,308, 2,307, 2,307 and 2,307. Every row scored once. |
| Main model | ROC AUC 0.764392, AP 0.892065, Brier 0.161435, ECE 0.009815 |
| Grouped repeat | ROC AUC 0.762574, AP 0.891426, Brier 0.162163, ECE 0.008479 |
| Held-out match rule | 1,545 historical non-adoptions among 2,850 flagged cases. Precision 54.21%, recall 50.16%, prevalence ratio 2.0306. |
| Final matching pool | Exact raw tree margin cutoff `margin <= 0.43837753043233507` (equivalent to inclusive risk cutoff `0.401956609` because Platt slope > 0). 2,885 of 11,537 records qualify identically across Python, Node 26 and Chromium, including boundary tie row 4,982 (zero-based 4981). |
| Python against TypeScript | 1,300 edit comparisons (max abs diff `2.220446049250313e-16`), boundary row 4,982 and neighbors bit-exact on raw margin, plus full 11,537-row eligibility bitset SHA-256 parity and match quote parity. |
| Guard and Ledger parity | Single shared approval function (`evaluateDecision`) verified across all 4 traffic patterns (96 events): Regular 0/24 blocked, Rapid burst 21/24, RM 1 spam 24/24 (22 risk-flagged, 24 invalid amount), Repeated amount 21/24. |
| Bundle and notices | Total `dist` size 1,283,918 bytes (1.22 MiB; lossy VP8 WebP portrait 799,076 bytes saved 78.84% vs 3.78 MB PNG, visually inspected at 1:1). `dist/THIRD_PARTY_NOTICES.txt` (16,598 bytes) bundles full MIT/ISC/SIL OFL 1.1 texts and is cached offline by `sw.js`. |
| Test commands | Python `pytest -v ml` 7/7 passed, `vitest run --reporter=verbose` 14/14 passed, `tsc --noEmit`, `vite build` (1,748 modules) and `node sw.mjs` passed. |

The [notebook](../notebook/petfinder_ai_fur_good.ipynb) shows all baselines, including the difference between a hard majority and training prevalence. See the [full report](../src/ml/report.json) for fold results, subgroup errors, feature permutation and cost assumptions (including realistic RM 15/30/65 button mixes and Optimistic's 13.89% effective match rate under the RM 500 cap).

## Browser checks

The matrix ran on the production output in a dedicated ego-browser space. The browser bypassed service workers and HTTP cache for online checks. [Machine-readable results](browser.json) contain 101 states across `/` and `/pawledger/` with 0 console errors, 0 uncaught page exceptions, 0 HTTP failures and 0 failed resource loads. Document and main panel overflow were measured separately as scroll size minus client size. No monitored control exceeded its width.

| Size | Horizontal and vertical excess |
| --- | --- |
| 1440 x 900 | 0 px and 0 px on both paths (including 3+ and 9+ paged receipts) |
| 1280 x 720 | 0 px and 0 px on both paths (including 3+ and 9+ paged receipts) |
| 390 x 844 | 0 px and 0 px on both paths (including 3+ and 9+ paged receipts, single-line pager) |

The [test](../tests/verify.mjs) verifies:
- All funding states: `Task funded` (after completion), `1:1 Match available`, `Partial match` (only when `match > 0` and capped by task or pool), `Direct completion` (RM 0 match when donor covers remaining balance), `Pool exhausted`, and `Direct funding`
- Receipt #1 showing `RM 30 of RM 45` and `RM 15 remaining`
- `Funded / View ledger` opening the exact completed receipt (#2, RM 45) and synchronized page even with trailing blocked logs, plus pagination-to-selection sync and back-navigation sync
- All 4 Guard patterns matching live Ledger rules
- Negative age rejection, `Unspecified breed (0)` display without mutating raw code `0`, `Cat + Shih Tzu` species-breed mismatch warning, `days freed` vs `more days` sign labels and hiding day estimates at slider 0
- Rejection of non-image files, 1024x1024 fully transparent PNG and 640x480 solid white PNG with zero photo-count or probability change
- Explicit photo-retention checkbox on profile cloning and persistent case identifiers on mobile (`Local N / Local photo`)
- In-app `THIRD_PARTY_NOTICES.txt` viewer online and offline
- Live browser eligibility and RM 15 + RM 15 match on boundary tie row 4,982 (zero-based 4981)

[Offline evidence](offline.json) records all 6 offline combinations (`/` and `/pawledger/` x 3 viewports) after shutting down the loopback server (`127.0.0.1:48173` closed), with HTTP cache disabled and `navigator.onLine === false`: full reload, receipt creation, profile creation and offline `THIRD_PARTY_NOTICES.txt` modal reading all succeeded with 0 errors. Test service workers and `pawledger/` caches were unregistered and removed (`remainingSw: 0`, `remainingPawCaches: 0`), and the task space closed cleanly in a separate round.

All 12 updated [screenshots](screens), the optimized WebP portrait and the 1600x900 editorial [cover](../writeup/cover_16x9.png) were inspected at native 1:1 resolution (with `slice_1to1.py` 900px tiles for assets exceeding 960px).

## Release limits

The threat model covers routine user input, overspending, rapid requests and session mistakes. Browser-only controls are bypassable and cannot secure real transactions. The model does not estimate causal uplift, shelter duration or donation conversion. Prices, stay gaps and budgets are planning assumptions.

The two optional competition training files were absent. External publication (GitHub push, public demo deployment, YouTube walkthrough recording and Kaggle submission) remains reserved for the parent release step after R2 audit approval.
