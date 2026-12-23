# PawLedger puts the next matching ringgit where it is most needed

A six-month-old dog has one photo and a RM 100 adoption fee. A visitor can spare RM 15. What can that buy?

Open the first record in PawLedger. Pick the RM 45 photo session. A simulated pet food sponsor adds RM 15 to the visitor's RM 15. The receipt shows exactly RM 15 left. A second visitor could close that gap. Even a larger offer stops at the remaining cost. No excess disappears into a general account.

This dog comes from a historical PetFinder.my record. The portrait is an illustration. The case is here to explain a decision, and no animal on this screen is soliciting funds.

## What the money buys

A visitor chooses photography, vaccination or sterilization. The planning costs are RM 45, RM 65 and RM 150 respectively. Visitors can offer RM 15, 30 or 65. A sponsor gets a capped budget and an itemized account of the work it supported. Direct gifts remain available outside the matching group.

The browser computes the risk that a historical listing like this one would lack a recorded adoption. Profiles at or above the training population's 75th risk percentile qualify for a ringgit-for-ringgit match, subject to the open balance and RM 500 pool. The donor sees both contributions before confirming. If the visitor can finish a task alone, the sponsor saves its budget for another case.

Every payment, sponsor commitment and release is simulated. The ledger lives in this tab and resets on reload. No bank information is collected. Funding a task never marks the animal as treated.

In a live pilot, a verified shelter or independent rescuer would post an approved quote. A payment provider would collect gifts and reserve the sponsor's share. The rescue would submit a completion record and invoice. After review, the provider would pay the clinic or photographer on the rescue's behalf. An expired or cancelled task would trigger a refund and restore the sponsor reservation. Legal review, partner agreements and payment integration remain open.

## How efficiently does the rule allocate matches?

The notebook reads 11,537 historical records from Google's public PetFinder sample. It checks the original file digest and uses all 13 predictors. There are 8,457 recorded adoptions and 3,080 other outcomes. The model cannot observe who donated, how long an animal stayed, or whether a sponsor would change the outcome.

Each of five stratified splits learns its own matching threshold on the training records. On the held-out records, the rule flagged 2,850 profiles. Of those, 1,545 lacked a recorded adoption. That is 54.21%, about twice the population rate of 26.70%. The rule reached 50.16% of all recorded non-adoptions. It also missed 1,535. Rescuers need a route to request support outside the model's priorities.

The notebook compares predictions for adoption on the same outer folds. Each line gives ROC AUC, average precision as the area under the stepwise precision-recall curve, Brier score and ten-bin expected calibration error, in that order.

| Predictor | Held-out scores |
| --- | --- |
| Always adopted | 0.5000 / 0.7330 / 0.2670 / 0.2670 |
| Training prevalence | 0.4999 / 0.7330 / 0.1957 / 0.0000 |
| Logistic regression | 0.7093 / 0.8554 / 0.1737 / 0.0132 |
| LightGBM | 0.7644 / 0.8922 / 0.1615 / 0.0116 |
| LightGBM with Platt calibration | 0.7644 / 0.8921 / 0.1614 / 0.0098 |

A constant prevalence can look well calibrated while ranking no individual cases. I chose 85 small trees with a sigmoid fitted to three inner folds. Calibration slightly reduced pooled probability errors and barely changed ranking. The individual outer fold ROC areas ranged from 0.753 to 0.777.

Identical input combinations recur. Keeping identical profiles in the same fold reduced calibrated ROC area to 0.7626. The data lacks dates and rescuer identifiers. We still need a later cohort and a shelter-level holdout.

Shuffling age within each test fold reduced ROC area by 0.131 on average. Breed and photo count followed at 0.073 and 0.032. At a probability threshold of 0.5, classification error was 23.1% for cats and 23.8% for dogs. It rose to 35.9% for animals aged six to twelve months. The opening case falls in that harder group. The notebook also reports errors by breed, photo count, vaccination and sterilization. Before deployment I would review match access across these groups and allow staff overrides.

## What a new photo changes

Upload a photo to measure focus, exposure, contrast, central edge concentration, colour variation and resolution locally. A cluttered room can fool the framing check. The coaching uses transparent pixel heuristics. Only adding a photo changes the model's photo count. The file stays on the device.

For the first dog, changing one photo to five moves estimated adoption from 27.26% to 42.97%. Waiving the fee alone adds 13.66 percentage points. Recording vaccination adds 0.53 points. Recording sterilization subtracts 2.33 points.

These associations cannot tell a rescuer what care to withhold. Animals waiting longer may accumulate treatments or photos. The comparison shows each edit separately and retains negative results. If two outcome groups differed by 30 occupied days, the photo scenario would translate to 4.71 hypothetical days freed. The slider changes that assumption. No measured stay reduction is claimed.

## A monthly budget for 1,000 active visitors

Static educational hosting within free limits and browser inference add USD 0.00 in service charges. The sandbox collects RM 0. A production allowance of RM 90 covers an API, database and monitoring. Assume one payment per donor at 3% plus RM 1, with free sponsor settlement.

| Scenario | Assumed gifts, match and funds left for care |
| --- | --- |
| Conservative | 10 donors give RM 15 each. Matching 15% adds RM 22.50. RM 172.50 gross leaves RM 68. |
| Base | 40 donors give RM 30 each. Matching 25% adds RM 300. RM 1,500 gross leaves RM 1,334. |
| Optimistic | 80 donors give RM 45 each. A 40% match share hits the RM 500 cap. RM 4,100 gross leaves RM 3,822. |

Matched volume depends on who attracts gifts and how much remains on each task. These assumptions exclude labour, disputes, compliance and taxes. None of the conversion rates has been measured.

## What could go wrong

The Guard view runs the same rate and amount checks as the ledger. A burst of 24 attempts blocks 21. A paced control blocks none. These are scripted checks. A person can reset the tab. A live service would need authenticated accounts, server-side limits, duplicate-payment protection, verified settlement notifications and reconciliation against provider invoices.

I would randomize match offers within risk bands and compare net new funds per visitor after refunds. I would also measure displaced gifts to other animals, false blocks and time to verified care. A match that shifts donations without increasing completed care would fail that test.
