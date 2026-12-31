# FileSure Dataset Analysis & Data-Engineering Specification

**Source Dataset:** `public/data/filings.json`
**SHA-256 Checksum:** `BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`
**File Size:** `3,164` bytes

> **Scope Note:** All findings, metrics, and anomaly assessments in this document are derived strictly from inspecting every record in `public/data/filings.json`. No mock data has been introduced and the source JSON has not been altered.

---

## Task 1: Dataset Structure

### 1.1 Top-Level Metadata & Company Identity
| Top-Level Key | Observed Value | Notes |
| --- | --- | --- |
| `company` | `Tarangini Packaging Private Limited` | Primary legal entity name |
| `note` | `This company and every figure are made up.` | Dataset disclaimer present in source JSON |
| `filings` | Array of `19` objects | Ordered roughly chronologically, with out-of-order entries |

**Company Identity & Governance Summary (Derived from Filings):**
- **Incorporation Date:** `2016-07-11` (`S1001`)
- **Initial Authorized/Paid-up Capital Field (`capital_inr`):** `100,000` INR (`S1001`)
- **Founding Directors:** `Meera Joshi`, `Arvind Rao` (`S1001`)
- **Board Change (`2020-12-02`):** `Arvind Rao` left (`S1130`); `Farah Khan` joined (`S1131`)
- **Shareholders Recorded:** `2` (`2016-17`, `S1015`), `2` (`2017-18`, `S1043`), `5` (`2022-23`, `S1205`)
- **Equity Raise:** `15,000` shares raising `4,500,000` INR on `2019-02-15` (`S1077`)
- **Debt Facilities Recorded:** `12,000,000` INR from `Sample Bank` (`S1102` registered, `S1190` repaid â€” see chronology anomaly in Task 4)

### 1.2 Record Counts & Filing Types (`form`)
- **Total raw records in `filings`:** `19`
- **Unique filing identifiers (`id`):** `18` (`S1081` appears twice)

| Filing Type (`form`) | Raw Record Count | Unique IDs | Record Identifiers |
| --- | ---: | ---: | --- |
| `Accounts` | 10 | 9 | `S1014`, `S1042`, `S1081` (Ã—2), `S1129`, `S1166`, `S1171`, `S1204`, `S1239`, `S1266` |
| `Annual return` | 3 | 3 | `S1015`, `S1043`, `S1205` |
| `Incorporation` | 1 | 1 | `S1001` |
| `Share allotment` | 1 | 1 | `S1077` |
| `Loan registered` | 1 | 1 | `S1102` |
| `Loan repaid` | 1 | 1 | `S1190` |
| `Director left` | 1 | 1 | `S1130` |
| `Director joined` | 1 | 1 | `S1131` |
| **Total** | **19** | **18** | â€” |

### 1.3 Complete Field Inventory (16 Unique Keys)
There is no uniform schema across filing types; fields are polymorphic by `form`:

| Field Name | Type | Present On | Notes |
| --- | --- | --- | --- |
| `id` | `string` | All 19 records | Duplicate value `S1081` at indices 6 and 7 |
| `form` | `string` | All 19 records | 8 distinct filing types |
| `filed` | `string` | All 19 records | 18 in `YYYY-MM-DD`, 1 in `DD/MM/YYYY` (`29/10/2019`) |
| `financial_year` | `string \| null` | All 19 records | `YYYY-YY` on 13 records; `null` on 6 event filings |
| `directors` | `string[]` | `Incorporation` (`S1001`) | `["Meera Joshi", "Arvind Rao"]` |
| `capital_inr` | `number` | `Incorporation` (`S1001`) | `100000` |
| `unit` | `string` | All 10 `Accounts` records | Values observed: `"rupees"`, `"lakhs"`, `"crores"` |
| `revenue` | `number` | All 10 `Accounts` records | Expressed in record's `unit` |
| `profit` | `number` | All 10 `Accounts` records | Expressed in record's `unit`; negative on `S1014`, `S1129` |
| `note` | `string` | `Accounts` (`S1171` only) | `"Revised"` |
| `shareholders` | `number` | All 3 `Annual return` records | `2`, `2`, `5` |
| `shares` | `number` | `Share allotment` (`S1077`) | `15000` |
| `raised_inr` | `number` | `Share allotment` (`S1077`) | `4500000` |
| `lender` | `string` | `Loan registered` (`S1102`), `Loan repaid` (`S1190`) | `"Sample Bank"` |
| `amount_inr` | `number` | `Loan registered` (`S1102`), `Loan repaid` (`S1190`) | `12000000` |
| `name` | `string` | `Director left` (`S1130`), `Director joined` (`S1131`) | `"Arvind Rao"`, `"Farah Khan"` |

### 1.4 Complete Filing Register (All 19 Records)
| Array Index | `id` | `form` | Raw `filed` | `financial_year` | Key Payload |
| ---: | --- | --- | --- | --- | --- |
| 0 | `S1001` | `Incorporation` | `2016-07-11` | `null` | `directors`: Meera Joshi, Arvind Rao; `capital_inr`: 100,000 |
| 1 | `S1014` | `Accounts` | `2017-10-28` | `2016-17` | `unit`: rupees; `revenue`: 1,840,000; `profit`: -310,000 |
| 2 | `S1015` | `Annual return` | `2017-11-26` | `2016-17` | `shareholders`: 2 |
| 3 | `S1042` | `Accounts` | `2018-10-30` | `2017-18` | `unit`: lakhs; `revenue`: 96.4; `profit`: 4.1 |
| 4 | `S1043` | `Annual return` | `2018-11-29` | `2017-18` | `shareholders`: 2 |
| 5 | `S1077` | `Share allotment` | `2019-02-15` | `null` | `shares`: 15,000; `raised_inr`: 4,500,000 |
| 6 | `S1081` | `Accounts` | `29/10/2019` | `2018-19` | `unit`: lakhs; `revenue`: 214.7; `profit`: 18.2 |
| 7 | `S1081` | `Accounts` | `2019-10-29` | `2018-19` | `unit`: lakhs; `revenue`: 214.7; `profit`: 18.2 |
| 8 | `S1102` | `Loan registered` | `2020-01-20` | `null` | `lender`: Sample Bank; `amount_inr`: 12,000,000 |
| 9 | `S1129` | `Accounts` | `2021-01-12` | `2019-20` | `unit`: lakhs; `revenue`: 198.3; `profit`: -22.6 |
| 10 | `S1130` | `Director left` | `2020-12-02` | `null` | `name`: Arvind Rao |
| 11 | `S1131` | `Director joined` | `2020-12-02` | `null` | `name`: Farah Khan |
| 12 | `S1166` | `Accounts` | `2022-10-27` | `2021-22` | `unit`: lakhs; `revenue`: 402.9; `profit`: 31.5 |
| 13 | `S1171` | `Accounts` | `2022-12-15` | `2021-22` | `unit`: lakhs; `revenue`: 412.9; `profit`: 29.8; `note`: Revised |
| 14 | `S1190` | `Loan repaid` | `2019-06-30` | `null` | `lender`: Sample Bank; `amount_inr`: 12,000,000 |
| 15 | `S1204` | `Accounts` | `2023-10-29` | `2022-23` | `unit`: crores; `revenue`: 6.38; `profit`: 0.54 |
| 16 | `S1205` | `Annual return` | `2023-11-28` | `2022-23` | `shareholders`: 5 |
| 17 | `S1239` | `Accounts` | `2024-10-30` | `2023-24` | `unit`: lakhs; `revenue`: 8.91; `profit`: 0.77 |
| 18 | `S1266` | `Accounts` | `2025-10-30` | `2024-25` | `unit`: lakhs; `revenue`: 1124.6; `profit`: 102.3 |

### 1.5 Missing, Null, and Duplicate Summary
- **Explicit `null` values:** `financial_year` is `null` on `6` event-based records (`S1001`, `S1077`, `S1102`, `S1130`, `S1131`, `S1190`). No other field contains `null` or empty strings.
- **Missing financial year coverage:** Between `2016-17` and `2024-25` (9 financial years), `2020-21` has **zero** filings (`Accounts` or `Annual return`).
- **Missing `Annual return` years:** Only `3` of `9` financial years have `Annual return` filings (`2016-17`, `2017-18`, `2022-23`); `6` years lack shareholder counts (`2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, `2024-25`).
- **Duplicate filing identifiers:** `S1081` appears twice (indices `6` and `7`) with identical financial figures and same calendar date (`29/10/2019` vs `2019-10-29`).

---

## Task 2: Financial Analysis

### 2.1 Unit Multipliers
| `unit` Value | Multiplier to INR |
| --- | ---: |
| `"rupees"` | `1` |
| `"lakhs"` | `100,000` (`1e5`) |
| `"crores"` | `10,000,000` (`1e7`) |

### 2.2 All `Accounts` Records (Raw + Normalized INR)
| ID | FY | Filed (ISO) | Unit | Raw Revenue | Raw Profit / (Loss) | Normalized Revenue (INR) | Normalized Profit / (Loss) (INR) | Status in Primary Series |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `S1014` | `2016-17` | `2017-10-28` | `rupees` | `1,840,000` | `-310,000` | `1,840,000` | `-310,000` | **Included** |
| `S1042` | `2017-18` | `2018-10-30` | `lakhs` | `96.4` | `4.1` | `9,640,000` | `410,000` | **Included** |
| `S1081` | `2018-19` | `2019-10-29` *(raw: `29/10/2019`)* | `lakhs` | `214.7` | `18.2` | `21,470,000` | `1,820,000` | **Merged/Deduplicated** |
| `S1081` | `2018-19` | `2019-10-29` | `lakhs` | `214.7` | `18.2` | `21,470,000` | `1,820,000` | **Included (Canonical)** |
| `S1129` | `2019-20` | `2021-01-12` | `lakhs` | `198.3` | `-22.6` | `19,830,000` | `-2,260,000` | **Included** |
| `S1166` | `2021-22` | `2022-10-27` | `lakhs` | `402.9` | `31.5` | `40,290,000` | `3,150,000` | **Superseded by `S1171`** |
| `S1171` | `2021-22` | `2022-12-15` | `lakhs` | `412.9` | `29.8` | `41,290,000` | `2,980,000` | **Included (Revised)** |
| `S1204` | `2022-23` | `2023-10-29` | `crores` | `6.38` | `0.54` | `63,800,000` | `5,400,000` | **Included** |
| `S1239` | `2023-24` | `2024-10-30` | `lakhs` | `8.91` | `0.77` | `891,000` | `77,000` | **Included (Flagged Anomaly)** |
| `S1266` | `2024-25` | `2025-10-30` | `lakhs` | `1,124.6` | `102.3` | `112,460,000` | `10,230,000` | **Included** |

### 2.3 Year-by-Year Primary Financial Summary (INR & Lakhs)
| Financial Year | Primary ID | Revenue (INR) | Revenue (Lakhs) | Profit / Loss (INR) | Profit / Loss (Lakhs) | Profit Margin | YoY Revenue Growth | YoY Profit Growth | Other Metrics / Notes |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `2016-17` | `S1014` | `â‚¹18,40,000` | `18.40` | `-â‚¹3,10,000` | `-3.10` | `-16.85%` | `N/A` (Base year) | `N/A` (Base year) | `shareholders`: `2` (`S1015`) |
| `2017-18` | `S1042` | `â‚¹96,40,000` | `96.40` | `â‚¹4,10,000` | `4.10` | `+4.25%` | `+423.91%` | `N/A` *(Loss â†’ Profit)* | `shareholders`: `2` (`S1043`) |
| `2018-19` | `S1081` | `â‚¹2,14,70,000` | `214.70` | `â‚¹18,20,000` | `18.20` | `+8.48%` | `+122.72%` | `+343.90%` | Equity raised `â‚¹45,00,000` (`S1077`, `2019-02-15`) |
| `2019-20` | `S1129` | `â‚¹1,98,30,000` | `198.30` | `-â‚¹22,60,000` | `-22.60` | `-11.40%` | `-7.64%` | `N/A` *(Profit â†’ Loss)* | Filed `2021-01-12` (later than Oct cycle) |
| `2020-21` | *Missing* | *Missing* | *Missing* | *Missing* | *Missing* | *N/A* | *N/A* | *N/A* | **No `Accounts` or `Annual return` filing** |
| `2021-22` | `S1171` | `â‚¹4,12,90,000` | `412.90` | `â‚¹29,80,000` | `29.80` | `+7.22%` | *Suppressed* *(2-yr gap)* | *Suppressed* *(2-yr gap)* | Revised (`S1171`) replaces `S1166` |
| `2022-23` | `S1204` | `â‚¹6,38,00,000` | `638.00` | `â‚¹54,00,000` | `54.00` | `+8.46%` | `+54.52%` | `+81.21%` | `shareholders`: `5` (`S1205`) |
| `2023-24` | `S1239` | `â‚¹8,91,000` | `8.91` | `â‚¹77,000` | `0.77` | `+8.64%` | `-98.60%` *(Anomaly)* | `-98.57%` *(Anomaly)* | Suspected `"lakhs"` vs `"crores"` unit error |
| `2024-25` | `S1266` | `â‚¹11,24,60,000` | `1,124.60` | `â‚¹1,02,30,000` | `102.30` | `+9.10%` | `+12,521.77%` *(Anomaly)* | `+13,185.71%` *(Anomaly)* | Distorted by `S1239` base |

### 2.4 Non-Statement Financial Metrics in Dataset
| Filing ID | Form | Filed Date | Metric | Value (INR) | Context |
| --- | --- | --- | --- | ---: | --- |
| `S1001` | `Incorporation` | `2016-07-11` | `capital_inr` | `â‚¹1,00,000` | Initial capital at incorporation |
| `S1077` | `Share allotment` | `2019-02-15` | `raised_inr` (`15,000` shares) | `â‚¹45,00,000` | Implied issue price `â‚¹300/share` (initial share count unknown) |
| `S1102` | `Loan registered` | `2020-01-20` | `amount_inr` | `â‚¹1,20,00,000` | Lender: `Sample Bank` |
| `S1190` | `Loan repaid` | `2019-06-30` | `amount_inr` | `â‚¹1,20,00,000` | Lender: `Sample Bank` (predates registration date) |

---

## Task 3: Revised Filings

### 3.1 Original vs. Revised Records (`2021-22`)
| Attribute | Original Filing (`S1166`) | Revised Filing (`S1171`) | Variance (`S1171 - S1166`) |
| --- | --- | --- | --- |
| `filed` | `2022-10-27` | `2022-12-15` | `+49 days` later |
| `financial_year` | `2021-22` | `2021-22` | Same FY |
| `unit` | `lakhs` | `lakhs` | Same unit |
| `revenue` | `402.9` (`â‚¹4,02,90,000`) | `412.9` (`â‚¹4,12,90,000`) | `+10.0 lakhs` (`+â‚¹10,00,000`, `+2.48%`) |
| `profit` | `31.5` (`â‚¹31,50,000`) | `29.8` (`â‚¹29,80,000`) | `-1.7 lakhs` (`-â‚¹1,70,000`, `-5.40%`) |
| Profit Margin | `7.82%` | `7.22%` | `-60 bps` |
| `note` | *(absent)* | `"Revised"` | Explicit revision marker |

### 3.2 Primary Series Selection Logic
When multiple `Accounts` records exist for the same `financial_year` (after exact-ID deduplication):
1. **Explicit Revision Priority:** Prefer records where `note` (case-insensitive) equals `"Revised"`.
2. **Latest Filing Date Tie-Breaker:** If multiple or zero records carry `"Revised"`, sort by normalized `filed` date descending (`YYYY-MM-DD`) and select the most recent filing.
3. **Deterministic Array-Order Fallback:** If dates also match, select the record appearing later in the source array.

**History Preservation Rule:**
`S1166` MUST NOT be deleted from the dataset. In the processed state:
- **Primary Financial Series:** Contains `S1171` for `2021-22` (with metadata `supersedes: "S1166"`).
- **Complete Filing History / Audit Log:** Retains both `S1166` (tagged `status: "superseded"`, `supersededBy: "S1171"`) and `S1171` (tagged `status: "active"`, `isRevised: true`).

---

## Task 4: Data Anomalies

### Anomaly 1 â€” Duplicate Filing ID & Date Format Mismatch (`S1081`)
1. **Exact Record Identifier:** `S1081` (array index `6` and array index `7`).
2. **Actual Values:**
   - Index `6`: `filed: "29/10/2019"`, `financial_year: "2018-19"`, `unit: "lakhs"`, `revenue: 214.7`, `profit: 18.2`.
   - Index `7`: `filed: "2019-10-29"`, `financial_year: "2018-19"`, `unit: "lakhs"`, `revenue: 214.7`, `profit: 18.2`.
3. **Nature of the Issue:** Exact duplicate filing (`id: "S1081"`) representing the same FY `2018-19` Accounts filing, with index `6` formatted in `DD/MM/YYYY` instead of ISO `YYYY-MM-DD`.
4. **Impact:** Naive parsing breaks `YYYY-MM-DD` string sorting/date parsing (`new Date("29/10/2019")` returns `Invalid Date` in JS), inflates filing counts (`19` vs `18`), and risks double-counting FY `2018-19` revenue (`429.4` lakhs) or creating duplicate chart points.
5. **Recommended Handling:** Normalize `DD/MM/YYYY` dates strictly to ISO `YYYY-MM-DD` first, then deduplicate identical `(id, normalizedFiled, payload)` records into a single canonical record (`S1081`, `filed: "2019-10-29"`), recording an audit entry that index `6` was merged as an exact duplicate.
6. **End-User Visibility:** **Yes (Data Quality / Audit Note).** Keep the UI charts clean with one `2018-19` entry, and display a subtle data-quality badge/drawer note explaining that duplicate record `S1081` (`29/10/2019`) was consolidated.

---

### Anomaly 2 â€” Suspected Unit-Scale Mislabelling & Extreme Revenue Drop (`S1239`)
1. **Exact Record Identifier:** `S1239` (array index `17`).
2. **Actual Values:** `form: "Accounts"`, `filed: "2024-10-30"`, `financial_year: "2023-24"`, `unit: "lakhs"`, `revenue: 8.91` (`â‚¹8,91,000`), `profit: 0.77` (`â‚¹77,000`).
   - Adjacent years: `S1204` (`2022-23`): `unit: "crores"`, `revenue: 6.38` (`â‚¹6,38,00,000`), `profit: 0.54` (`â‚¹54,00,000`); `S1266` (`2024-25`): `unit: "lakhs"`, `revenue: 1124.6` (`â‚¹11,24,60,000`), `profit: 102.3` (`â‚¹1,02,30,000`).
3. **Nature of the Issue:** Under its literal `unit: "lakhs"`, revenue collapses `-98.60%` (`â‚¹6.38 Cr` â†’ `â‚¹8.91 L`) in `2023-24` and surges `+12,521.77%` (`â‚¹8.91 L` â†’ `â‚¹11.246 Cr`) in `2024-25`, while profit margin stays virtually identical (`8.46%` â†’ `8.64%` â†’ `9.10%`). Had `S1239` been meant as `"crores"` (`â‚¹8.91 Cr` revenue, `â‚¹0.77 Cr` profit), revenue growth would be `+39.66%` (`2022-23 â†’ 2023-24`) and `+26.22%` (`2023-24 â†’ 2024-25`).
4. **Impact:** Creates a massive visual trough in revenue/profit charts, produces extreme misleading YoY percentages (`-98.60%` and `+12,521.77%`), and distorts multi-year CAGR/average calculations if unflagged.
5. **Recommended Handling:** **Do not silently alter the raw unit.** Preserve literal normalized values (`â‚¹8,91,000` / `â‚¹77,000`) as the factual baseline, tag `S1239` with a `HIGH` severity `UNIT_SCALE_SUSPECT` anomaly flag, and optionally provide an explicit, clearly labeled analyst "What-If: Treat S1239 as Crores" inspection toggle rather than mutating source truth.
6. **End-User Visibility:** **Yes (Prominent Warning & Chart Annotation).** Must be clearly highlighted to the user on both the financial chart and the anomaly log.

---

### Anomaly 3 â€” Inconsistent Financial Units Across `Accounts` Filings
1. **Exact Record Identifier:** All `Accounts` filings (`S1014`, `S1042`, `S1081`, `S1129`, `S1166`, `S1171`, `S1204`, `S1239`, `S1266`).
2. **Actual Values:** `S1014` uses `"rupees"` (`1840000`), `S1204` uses `"crores"` (`6.38`), and the remaining `8` records use `"lakhs"`.
3. **Nature of the Issue:** Mixed reporting scales (`1`, `10^5`, `10^7`) across consecutive financial years.
4. **Impact:** Plotting raw `revenue` or `profit` directly would render `S1014` (`1,840,000`) ~1,636Ã— larger than `S1266` (`1,124.6`), completely inverting the company's growth story.
5. **Recommended Handling:** Normalize all monetary amounts to integer INR (`Math.round(value * multiplier)`) during ingestion, and convert uniformly at display time (e.g., all series displayed in Lakhs or Crores) while preserving raw values + raw unit in tooltips/details.
6. **End-User Visibility:** **Yes (Standardized Display Unit + Raw Unit Reference).** Display normalized values in charts/KPIs and show original reported units in filing drill-downs.

---

### Anomaly 4 â€” Missing Financial Year (`2020-21`)
1. **Exact Record Identifier:** Gap between `S1129` (`financial_year: "2019-20"`, index `9`) and `S1166` / `S1171` (`financial_year: "2021-22"`, indices `12`â€“`13`).
2. **Actual Values:** Zero records exist with `financial_year: "2020-21"`.
3. **Nature of the Issue:** Complete absence of financial statements (and annual return) for FY `2020-21`.
4. **Impact:** Drawing a continuous line chart directly from `2019-20` to `2021-22` visually implies linear interpolation over a missing year; treating `2021-22` vs `2019-20` (`+108.22%`) as 1-year YoY growth overstates annual growth.
5. **Recommended Handling:** Include `2020-21` explicitly as a `missing` slot on the financial timeline (`revenueInr: null`, `profitInr: null`), break/dash the chart connector across the gap (`connectNulls={false}` or dashed gap indicator), and suppress 1-year YoY growth for `2021-22` (reporting `N/A â€” prior year 2020-21 missing`).
6. **End-User Visibility:** **Yes (Explicit Gap Marker on Timeline & Charts).** Essential for honest storytelling.

---

### Anomaly 5 â€” Conflicting / Revised Financial Statement (`S1166` vs `S1171`)
1. **Exact Record Identifier:** `S1166` (index `12`) and `S1171` (index `13`).
2. **Actual Values:** Both cover `financial_year: "2021-22"`; `S1166` (`2022-10-27`) reports `revenue: 402.9`, `profit: 31.5`; `S1171` (`2022-12-15`, `note: "Revised"`) reports `revenue: 412.9`, `profit: 29.8`.
3. **Nature of the Issue:** Two valid, non-identical `Accounts` filings for the same financial year.
4. **Impact:** Double-counting or choosing the wrong filing shifts `2021-22` revenue by `â‚¹10,00,000` and profit by `-â‚¹1,70,000`.
5. **Recommended Handling:** Use `S1171` in the primary series (Task 3 rules) and mark `S1166` as `superseded` in the filing history with delta annotations (`+10.0 L` revenue, `-1.7 L` profit).
6. **End-User Visibility:** **Yes (Revision Indicator & Filing History Comparison).**

---

### Anomaly 6 â€” Loan Chronology Inversion (`S1102` vs `S1190`)
1. **Exact Record Identifier:** `S1102` (index `8`) and `S1190` (index `14`).
2. **Actual Values:**
   - `S1102`: `form: "Loan registered"`, `filed: "2020-01-20"`, `lender: "Sample Bank"`, `amount_inr: 12000000`.
   - `S1190`: `form: "Loan repaid"`, `filed: "2019-06-30"`, `lender: "Sample Bank"`, `amount_inr: 12000000`.
3. **Nature of the Issue:** `Loan repaid` (`2019-06-30`) is dated **204 days earlier** than `Loan registered` (`2020-01-20`) for the same lender and exact amount (`â‚¹1.20 Cr`), even though `S1190` has a higher sequential ID (`S1190` > `S1102`) and appears in array index `14` (between `2022-12-15` and `2023-10-29`).
4. **Impact:** Chronological debt timelines break or display negative loan duration (`-204 days`); active-debt status calculation becomes ambiguous.
5. **Recommended Handling:** Do not guess or rewrite `2019-06-30` (e.g., to `2023-06-30`). Keep raw dates intact, flag the `Sample Bank` loan pair with a `CHRONOLOGY_CONFLICT` warning, and mark net debt timeline status as `"Unverified / Date Conflict"` rather than asserting active/repaid dates definitively.
6. **End-User Visibility:** **Yes (Debt Timeline & Anomaly Log Warning).**

---

### Anomaly 7 â€” Out-of-Order Array Sequence & Late FY `2019-20` Filing (`S1129` vs `S1130`/`S1131`)
1. **Exact Record Identifier:** `S1129` (index `9`), `S1130` (index `10`), `S1131` (index `11`), and `S1190` (index `14`).
2. **Actual Values:**
   - `S1129` (`Accounts`, `2019-20`) has `filed: "2021-01-12"` at index `9`, preceding `S1130`/`S1131` (`filed: "2020-12-02"`) at indices `10`â€“`11`. Notice also `S1129` was filed in January (`2021-01-12`), whereas all other `Accounts` filings were filed in Octoberâ€“December.
   - `S1190` (`filed: "2019-06-30"`) sits at index `14` between `2022-12-15` and `2023-10-29`.
3. **Nature of the Issue:** Source JSON array is not strictly sorted by `filed` date, and ID sequence (`S1129` < `S1130`) does not strictly match `filed` date order.
4. **Impact:** Rendering filings in raw array order produces an out-of-order timeline.
5. **Recommended Handling:** Always sort timelines explicitly by normalized `filed` date (with `id` as tie-breaker), never rely on raw array index for chronology, and note `S1129`'s later January filing date (`2021-01-12`).
6. **End-User Visibility:** **Partial.** Sort timelines automatically for the user; surface `S1190` (above) prominently and note out-of-order source rows only in the data-quality/audit section.

---

### Anomaly 8 â€” Sparse `Annual return` Coverage
1. **Exact Record Identifier:** `S1015` (`2016-17`), `S1043` (`2017-18`), `S1205` (`2022-23`), and absence of `Annual return` for `2018-19`, `2019-20`, `2020-21`, `2021-22`, `2023-24`, `2024-25`.
2. **Actual Values:** `shareholders` is `2` in `2016-17` and `2017-18`, then jumps to `5` in `2022-23` with no intermediate `Annual return` records (even though `S1077` Share allotment occurred on `2019-02-15`).
3. **Nature of the Issue:** Missing governance snapshots across 6 of 9 financial years.
4. **Impact:** Shareholder count cannot be plotted as a continuous annual series without fabricating intermediate values.
5. **Recommended Handling:** Display shareholder counts only for years where `Annual return` records exist (`2`, `2`, `5`) as discrete observations; never forward-fill or interpolate missing years silently.
6. **End-User Visibility:** **Yes (Discrete Badges / Sparse Governance Note).**

---

### Anomaly 9 â€” `null` `financial_year` on Event Filings & Floating-Point Scaling Artifacts
1. **Exact Record Identifier:**
   - `financial_year: null` on `S1001`, `S1077`, `S1102`, `S1130`, `S1131`, `S1190`.
   - IEEE-754 float artifact on `S1042` (`4.1 * 1e5 = 409999.99999999994`) and `S1266` (`1124.6 * 1e5 = 112459999.99999999`).
2. **Actual Values:** See above.
3. **Nature of the Issue:** Event filings are point-in-time rather than FY-scoped; naive JS floating-point multiplication introduces `.99999999` precision drift.
4. **Impact:** Grouping all filings by `financial_year` would drop event filings into an `"undefined"`/`"null"` bucket; unrounded floats cause ugly formatting or slight comparison inaccuracies.
5. **Recommended Handling:** Derive Indian FY (`Aprâ€“Mar`) only as a secondary tag (`derivedFy`) when mapping events onto an FY timeline while preserving `financial_year: null`; use `Math.round(value * multiplier)` for integer INR normalization.
6. **End-User Visibility:** **No (Internal Engineering Rule)** for float rounding; **Optional** for derived FY mapping (clearly labeled as derived from `filed` date).

---

## Task 5: Financial Calculation Rules

### 5.1 Unit Normalization
- Supported mapping: `{ rupees: 1, lakhs: 100_000, crores: 10_000_000 }`.
- Formula: `normalizedInr = Math.round(rawValue * UNIT_MULTIPLIER[unit])`.
- If `unit` is unrecognized or `rawValue` is not a finite number, return `null` and log a validation error.

### 5.2 Profit Margin (%)
$$\text{Profit Margin (\%)} = \frac{\text{Profit}_{\text{INR}}}{\text{Revenue}_{\text{INR}}} \times 100$$
- **Guardrail:** If `Revenue_INR === null || Revenue_INR <= 0`, return `null` (display `"N/A"`).
- **Negative Profit:** Allowed and valid (e.g., `2016-17`: `-16.85%`; `2019-20`: `-11.40%`). Display clearly as a negative margin / net loss.

### 5.3 Revenue Growth (% YoY)
$$\text{Revenue Growth (\%)} = \frac{\text{Revenue}_{t} - \text{Revenue}_{t-1}}{\text{Revenue}_{t-1}} \times 100$$
- **Consecutive Year Requirement:** Only compute YoY growth when `startYear(FY_t) - startYear(FY_{t-1}) === 1`.
  - Because `2020-21` is missing, `2021-22` vs `2019-20` has a **2-year gap**: suppress 1-year YoY (`null`, display `"N/A (2020-21 missing)"`). *(If a multi-year change is ever shown separately, label it explicitly as `"2-year change (2019-20 to 2021-22): +108.22%"`, never `"YoY"`.)*
- **Zero/Negative Base Guardrail:** If `Revenue_{t-1} === null || Revenue_{t-1} <= 0 || Revenue_t === null`, return `null` (`"N/A"`).
- **Anomaly Flagging:** When `Math.abs(growth) > 500%` or a unit-scale anomaly is flagged (`S1239`, `S1266`), compute/display only alongside an explicit anomaly badge warning the reader that `S1239` distorts `2023-24` and `2024-25` growth percentages.

### 5.4 Profit Growth (% YoY)
$$\text{Profit Growth (\%)} = \frac{\text{Profit}_{t} - \text{Profit}_{t-1}}{\text{Profit}_{t-1}} \times 100$$
- **Strict Sign & Consecutive-Year Guardrails (Never produce misleading sign-flipped percentages):**
  - Return `null` (`"N/A"`) if `FY_t` and `FY_{t-1}` are not consecutive (`2021-22`).
  - Return `null` (`"N/A"`) if `Profit_{t-1} <= 0` OR `Profit_t <= 0`:
    - `2016-17 â†’ 2017-18` (`-3.10 L â†’ +4.10 L`): Standard formula `((4.10 - (-3.10)) / -3.10) * 100 = -232.26%` is mathematically inverted and misleading. Instead return `null` with semantic label **`"Turned Profitable (+â‚¹7.20 L swing)"`**.
    - `2018-19 â†’ 2019-20` (`+18.20 L â†’ -22.60 L`): Rather than `-224.18%`, display **`"Turned to Loss (-â‚¹40.80 L swing)"`** (or suppress `%` as `null` and show absolute INR delta).
  - Return `null` if `Profit_{t-1} === 0` (division by zero).
  - Only compute percentage where both consecutive years are strictly positive (`2017-18 â†’ 2018-19`: `+343.90%`; `2021-22 â†’ 2022-23`: `+81.21%`; and flagged anomaly pairs involving `S1239`).

### 5.5 Missing Financial Data
- Represent missing years (`2020-21`) explicitly in the continuous `2016-17 .. 2024-25` financial spine with `status: "missing"` and `null` numeric metrics.
- Never substitute `0` for `null` (zero implies â‚¹0 revenue; `null` accurately communicates missing data).

---

## Task 6: Proposed Data-Processing Architecture for React

Keep the React UI completely decoupled from raw JSON quirks by implementing a deterministic, pure-JavaScript pipeline before any component renders:

```text
public/data/filings.json
   â”‚
   â–¼
src/services/filingsService.js        (fetch raw JSON)
   â”‚
   â–¼
src/utils/pipeline/
  â”œâ”€â”€ normalizeDates.js               (DD/MM/YYYY & YYYY-MM-DD -> ISO + Date validation)
  â”œâ”€â”€ deduplicateFilings.js           (Merge exact duplicate IDs like S1081; log audit trail)
  â”œâ”€â”€ normalizeFinancials.js          (rupees/lakhs/crores -> integer INR + unit metadata)
  â”œâ”€â”€ resolvePrimarySeries.js         (FY spine 2016-17..2024-25, Revised precedence, 2020-21 gap)
  â”œâ”€â”€ detectAnomalies.js              (Scale drop S1239, Loan inversion S1102/S1190, missing FY, dupes)
  â”œâ”€â”€ calculateMetrics.js             (Guarded YoY rev/profit growth, margins, KPIs)
  â””â”€â”€ buildCompanyStory.js            (Orchestrator returning clean domain model)
   â”‚
   â–¼
src/hooks/useFilingsData.js           (Memoizes processed domain model for UI components)
```

### Key Architectural Principles
1. **Immutability & Dual Views:** Keep `rawFilings` (all 19 records) and `filingHistory` (18 deduplicated records including superseded `S1166`) alongside `financialSeries` (9 FY slots `2016-17` to `2024-25` with explicit `missing` slot for `2020-21`).
2. **Pure, Testable Functions:** Every transformation module in `src/utils/pipeline/` operates on plain JS objects with zero React dependencies, making unit testing straightforward.
3. **Anomaly-First Domain Output:** `buildCompanyStory` returns `{ company, disclaimer, financialSeries, filingHistory, eventsTimeline, governanceSummary, debtSummary, anomalies, dataQualityStats }` so any chart, KPI card, or table automatically inherits guarded metrics and anomaly flags without duplicating business logic in JSX.

---

## Independent Verification Summary
All counts, checksums, INR conversions, margins, YoY growth rates, and chronological checks in this report were independently verified against `public/data/filings.json` using a read-only Node.js audit script:
- File SHA-256 unchanged (`BA2E47F2F4185975D3F34483F1397BAF8E0A6DB06C57D84D1BADDD862DADFF1C`).
- `19` raw records, `18` unique IDs, `8` filing types, `16` unique keys verified programmatically.
- All INR normalizations, margins, guarded growth suppressions, and chronological orderings verified against raw values.
