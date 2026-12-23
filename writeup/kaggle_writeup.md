# PawLedger puts the next matching ringgit where it is most needed

A six-month-old dog has one photo and a RM 100 adoption fee. A visitor can spare RM 15. What can that buy?

Open the first record in PawLedger. Pick the RM 45 photo session. A simulated pet food sponsor adds RM 15 to the visitor's RM 15. The receipt shows RM 30 of RM 45 funded and RM 15 remaining. A second visitor can close that gap directly, saving the sponsor pool for another animal. Even a larger offer stops at the remaining cost. No excess disappears into a general account.

This dog comes from a historical PetFinder.my record. The portrait is a species illustration. The case is here to explain a decision, and no animal on this screen is soliciting funds.

## What the money buys

A visitor chooses photography, vaccination or sterilization. Planning costs are RM 45, RM 65 and RM 150 respectively. Visitors can offer RM 15, 30 or 65. A sponsor gets a capped RM 500 pool and an itemized ledger of each task it supported. Direct gifts remain available when a profile falls outside the matching group, when a donor covers the remaining task balance alone, or when the sponsor pool runs out. The interface separates funded tasks, 1:1 matches, partial matches (only when match > 0), direct completion (RM 0 match), exhausted pools and direct funding.

The browser computes the risk that a historical listing like this one would lack a recorded adoption. Profiles at or above the training population's 75th risk percentile qualify for a ringgit-for-ringgit match, subject to open task balance and pool balance. Because the fitted Platt slope is positive, both Python and TypeScript apply the identical raw tree margin cutoff (`margin <= 0.438378`, the 25th margin percentile), guaranteeing 100% agreement across all 11,537 records and exact boundary ties regardless of runtime math library differences.

Every payment, sponsor commitment and release is simulated. The ledger lives in the browser tab and resets on reload. No bank information is collected. Funding a task never marks the animal as treated.

In a live pilot, a verified shelter or independent rescuer would post an approved quote. A payment provider would collect gifts and reserve the sponsor's share. The rescue would submit a completion record and invoice. After review, the provider would pay the clinic or photographer on the rescue's behalf. An expired or cancelled task would trigger a refund and restore the sponsor reservation. Legal review, partner agreements and payment integration remain open.

## How efficiently does the rule allocate matches?

The notebook reads 11,537 historical records from Google's public PetFinder sample, locks the original file SHA-256 digest and uses all 13 predictors. There are 8,457 recorded adoptions and 3,080 other outcomes. The model cannot observe who donated, how long an animal stayed, or whether a sponsor would change the outcome.

Each of five stratified outer folds learns its own matching threshold on training rows. On held-out rows, the rule flagged 2,850 profiles. Of those, 1,545 lacked a recorded adoption (54.21%, 2.03x the 26.70% population rate). The rule reached 50.16% of all recorded non-adoptions and missed 1,535. Rescuers need a manual override route outside model priorities.

The notebook compares adoption predictions on the same outer folds (ROC AUC, stepwise average precision, Brier score and ten-bin ECE):

| Predictor | Held-out scores |
| --- | --- |
| Always adopted | 0.5000 / 0.7330 / 0.2670 / 0.2670 |
| Training prevalence | 0.4999 / 0.7330 / 0.1957 / 0.0000 |
| Logistic regression | 0.7093 / 0.8554 / 0.1737 / 0.0132 |
| LightGBM | 0.7644 / 0.8922 / 0.1615 / 0.0116 |
| LightGBM with Platt calibration | 0.7644 / 0.8921 / 0.1614 / 0.0098 |

A constant prevalence looks well calibrated while ranking no cases. I chose 85 small CPU trees with a two-parameter sigmoid fitted to three inner folds. Calibration slightly reduced pooled probability error while preserving ranking. Outer fold ROC areas ranged from 0.753 to 0.777.

Identical input combinations recur. Grouping identical tuples into the same fold reduced calibrated ROC area to 0.7626 (precision 53.54%, lift 2.01x). Because dates and rescuer IDs are absent, temporal and shelter-level holdouts remain necessary before deployment.

Shuffling age within each validation fold reduced ROC area by 0.131 on average, followed by breed (0.073) and photo count (0.032). At a 0.50 threshold, classification error was 23.1% for cats, 23.8% for dogs and 35.8% (793/2,212) for animals aged six to twelve months. The opening case falls in that harder group. Uncoded breeds (`0`) stay intact for scoring while displaying as `Unspecified breed (0)`, and species-breed mismatches trigger an editor warning.

## What a new photo changes

Upload a JPEG, PNG or WebP to inspect sharpness (Laplacian variance), brightness (exposure), tone range (contrast), central edge framing, colour richness (chroma SD) and resolution locally in the browser. Blank, solid-colour or fully transparent files are rejected before scoring so empty uploads cannot inflate photo count. The file stays on the device, and only adding an accepted photo increments the model's photo count.

For the first dog, moving from one photo to five shifts estimated adoption from 27.26% to 42.97%. Waiving the fee alone adds 13.66 percentage points. Recording vaccination adds 0.53 points. Recording sterilization subtracts 2.33 points.

These retrospective associations cannot tell a rescuer what care to withhold, because longer-staying animals may accumulate procedures or photos. The editor shows each edit separately, retains negative results and labels positive deltas as `days freed` and negative deltas as `more days` under the user-chosen stay gap slider (hiding day estimates when set to 0). If adopted and non-adopted cases differed by 30 occupied days, five photos would correspond to 4.71 hypothetical days freed. No measured stay reduction is claimed.

## A monthly budget for 1,000 active visitors

Static educational hosting within free limits and local browser inference add USD 0.00 in serving charges, with a WebP portrait keeping the entire static bundle near 1.2 MB. The sandbox collects RM 0. For a live pilot at 1,000 MAU (~15,000 API calls/month, 10 to 80 ledger transactions, < 1 GB database), the RM 90 monthly cloud allowance (~USD 20.50 at RM 4.40/USD) budgets USD 10 (RM 45) for a paid serverless API/webhook tier (e.g., Cloudflare Workers Paid USD 5 plus egress/email buffer), USD 7 (RM 30) for a starter managed Postgres instance (e.g., Render/Neon entry tier) and USD 3.50 (RM 15) for 1 GB log retention and uptime alerts. Payment processing assumes 3% plus RM 1 per donor gift and fee-free sponsor settlement. Each scenario's mean gift reflects realistic mixes of the RM 15, RM 30 and RM 65 buttons:

| Scenario | Monthly assumptions, effective match and net funds for care |
| --- | --- |
| Conservative | 1% conversion (10 donors: 10 x RM 15, mean RM 15 = RM 150). 15.0% match adds RM 22.50. RM 172.50 gross less RM 14.50 fees and RM 90 cloud leaves RM 68. |
| Base | 4% conversion (40 donors: 14 x RM 15 + 20 x RM 30 + 6 x RM 65, mean RM 30 = RM 1,200). 25.0% match adds RM 300. RM 1,500 gross less RM 76 fees and RM 90 cloud leaves RM 1,334. |
| Optimistic | 8% conversion (80 donors: 18 x RM 15 + 20 x RM 30 + 42 x RM 65, mean RM 45 = RM 3,600). 40% pre-cap demand hits the RM 500 pool cap, yielding a 13.89% effective match rate (500/3,600). RM 4,100 gross less RM 188 fees and RM 90 cloud leaves RM 3,822. |

These budgets exclude labour, disputes, compliance and taxes. None of the conversion rates has been measured; validating conversion requires an instrumented pilot funnel across real shelter traffic.

## What could go wrong

Traffic Guard and the Care Ledger execute the exact same approval function (`evaluateDecision`). Only RM 15, 30 or 65 gifts are valid, and rolling-window risk scores at 60+ block attempts. Across 24 scripted attempts, regular gifts allow 24/24, rapid burst blocks 21/24, repeated RM 15 blocks 21/24, and RM 1 micro-spam blocks 24/24 (all 24 fail the amount check; 22 also trigger micro-spam/repeat risk flags). Local tab controls can be reset by reloading; production payments require authenticated accounts, server-side rate limits, idempotent settlement, webhook verification and invoice reconciliation.

Before scaling, I would randomize match offers within risk bands during a verified-shelter pilot and compare net incremental funds per visitor after refunds, alongside displaced gifts to non-matched animals, false blocks and time to verified care. A match that merely shifts donations without increasing completed care would fail that test.

---
**Links**: [Live Sandbox](https://00cute0514.github.io/pawledger/) | [2-Min Demo](https://youtu.be/OfLlib-7nQE) | [GitHub Repo](https://github.com/00cute0514/pawledger)

Written material is licensed under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/); source code is licensed under the MIT License (see `LICENSE` and bundled `THIRD_PARTY_NOTICES.txt`).
