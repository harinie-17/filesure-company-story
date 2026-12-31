# FileSure Data Intelligence Methodology

This document defines the implemented pure-JavaScript data processing pipeline located in `src/constants/`, `src/services/`, and `src/utils/`. Every transformation is non-destructive: `public/data/filings.json` is never modified, and all raw values, dates, and units remain attached to processed records for traceability.

---

## 1. Pipeline Architecture & Module Responsibilities

| Module | Path | Responsibility |
| --- | --- | --- |
| Constants | `src/constants/dataset.js` | Canonical form names, unit multipliers (`rupees`, `lakhs`, `crores`), record status flags, anomaly codes/severities, and growth suppression reasons. |
| Dataset Loading & Validation | `src/services/filingsService.js` | Fetches `/data/filings.json` and validates top-level structure (`company`, `filings`) and required per-form fields (`id`, `form`, `filed`, numeric `revenue`/`profit`, `unit` for `Accounts`). |
| Date Normalization | `src/utils/dateNormalization.js` | Normalizes `YYYY-MM-DD` and `DD/MM/YYYY` into ISO `YYYY-MM-DD` with Gregorian calendar validation, parses `YYYY-YY` financial years, builds continuous FY spines, and computes day deltas. |
| Filing Deduplication | `src/utils/filingDeduplication.js` | Detects duplicate `id` values (`S1081`), compares canonical payload signatures, merges identical records into one calculation row (preferring ISO date format), retains all raw rows in `historyRecords`, and records a human-readable deduplication reason. |
| Financial Unit Normalization | `src/utils/financialNormalization.js` | Converts `rupees` (`1`), `lakhs` (`10^5`), and `crores` (`10^7`) to exact integer INR via decimal digit shifting (`convertToIntegerInr`), eliminating IEEE-754 floating-point drift while preserving original values and units. |
| Revised Filing Resolution | `src/utils/revisedFilings.js` | Resolves multiple `Accounts` filings per FY using precedence: (1) explicit `note: "Revised"`, (2) latest ISO `filed` date, (3) later source index. Selects `S1171` for FY `2021-22` and marks `S1166` as `superseded` without removing either record. |
| Financial Calculations | `src/utils/financialCalculations.js` | Builds the continuous FY spine (`2016-17`..`2024-25` with explicit `missing` slot for `2020-21`), computes guarded profit margins, revenue growth, profit/loss movement, and the unverified `S1239` `crores` what-if comparison. |
| Anomaly Detection | `src/utils/anomalyDetection.js` | Surfaces structured anomalies for duplicates, mixed date formats, mixed units, revised filings, missing FY `2020-21`, suspected unit scale discrepancy (`S1239`), loan chronology inversion (`S1102` vs `S1190`), out-of-order source records, and sparse annual returns. |
| Timeline & Domain Summaries | `src/utils/timelineGenerator.js` | Sorts all 8 filing types by normalized ISO filing date, preserves actual filing IDs, distinguishes `filedDate` from `financialYear`, and generates `governance` and `debt` summaries. |
| Pipeline Orchestrator | `src/services/companyStoryService.js` | Composes all modules in `buildCompanyStory(rawDataset)` so React UI layers consume verified domain data with zero business logic in components. |

---

## 2. Core Data Integrity Rules

### A. Duplicate Handling (`S1081`)
- Identical duplicate IDs are consolidated by canonical payload comparison so calculations never double-count `2018-19` financials (`₹2,14,70,000` revenue, `₹18,20,000` profit).
- Both raw rows (indices `6` and `7`) remain in `filingHistory` with `recordStatus: "duplicate_merged"` on the redundant row and an explicit `deduplicationNote`.

### B. Revised Statements (`S1166` vs `S1171`)
- `S1171` (`filed: 2022-12-15`, `note: "Revised"`) is the primary FY `2021-22` record (`₹4,12,90,000` revenue, `₹29,80,000` profit).
- `S1166` (`filed: 2022-10-27`) stays in `filingHistory` and `timeline` marked `recordStatus: "superseded"`, `supersededById: "S1171"`.

### C. Integer INR Normalization
- Decimal digit shifting (`convertToIntegerInr`) prevents artifacts such as `4.1 * 100000 = 409999.99999999994` (`S1042`) and `1124.6 * 100000 = 112459999.99999999` (`S1266`).

### D. Guarded Financial Calculations
- **Missing Years:** `2020-21` is represented as `{ isMissing: true, revenueInr: null, profitInr: null }`. Because `2021-22` does not immediately follow `2019-20` (`startYear` difference is `2`), 1-year YoY revenue and profit growth for `2021-22` are suppressed (`null`, reason `MISSING_PRIOR_YEAR`).
- **Negative / Sign-Flip Profit Transitions:** Percentage profit growth is suppressed (`null`, reason `SIGN_CHANGE`) on `2016-17 → 2017-18` (`-₹3.10 L → +₹4.10 L`) and `2018-19 → 2019-20` (`+₹18.20 L → -₹22.60 L`). Absolute INR deltas (`+₹7,20,000`, `-₹40,80,000`) and semantic labels (`turned_profitable`, `turned_to_loss`) are returned instead.
- **Profit Margin:** Computed as `(profitInr / revenueInr) * 100` rounded to 2 decimals, returning `null` if `revenueInr <= 0` or `null`.

### E. `S1239` Literal Truth vs. Unverified What-If
- `S1239` (`2023-24`, `unit: "lakhs"`, `revenue: 8.91`, `profit: 0.77`) is **never** silently altered in the primary financial series (`₹8,91,000` revenue, `₹77,000` profit, `-98.60%` YoY).
- `buildS1239WhatIfComparison(financialSeries)` produces a separate comparison object explicitly flagged `isVerified: false` showing hypothetical `"crores"` metrics (`₹8,91,00,000` revenue, `₹77,00,000` profit, `+39.66%` in `2023-24`, `+26.22%` in `2024-25`).

### F. Loan Chronology Conflict (`S1102` vs `S1190`)
- Neither `S1102` (`2020-01-20`) nor `S1190` (`2019-06-30`) is modified.
- `buildDebtSummary` and `detectAnomalies` mark the facility `status: "unresolved_chronology_conflict"` with `daysDifference: -204` so the conflict remains transparent to reviewers and users.
