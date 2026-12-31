# FileSure — Company Story

An interactive corporate intelligence application for **Tarangini Packaging Private Limited** built with React, Vite, Recharts, and Lucide React. The application transforms raw, real-world-style corporate filing JSON (`public/data/filings.json`) into a transparent financial narrative, chronological journey, anomaly audit centre, and searchable filing register without mutating or fabricating source records.

---

## Technology Stack

- **Frontend:** React 18 (JavaScript), CSS design tokens & responsive layouts
- **Build Tool:** Vite 6
- **Visualizations:** Recharts (`BarChart`, `LineChart`, `ResponsiveContainer`)
- **Icons:** Lucide React
- **Testing:** Vitest

---

## Architecture

Business logic and data processing are strictly separated from React presentation components:

```text
public/data/filings.json          # Unmodified source dataset (19 raw records)
src/
├── constants/
│   └── dataset.js                # Form names, unit multipliers, anomaly codes
├── services/
│   ├── filingsService.js         # Fetches and validates raw dataset structure
│   └── companyStoryService.js    # Pure pipeline orchestrator (buildCompanyStory)
├── utils/
│   ├── dateNormalization.js      # ISO / DD/MM/YYYY normalization, FY spine, day deltas
│   ├── filingDeduplication.js    # Duplicate ID detection & canonical merging
│   ├── financialNormalization.js # Integer INR scaling (rupees, lakhs, crores)
│   ├── revisedFilings.js         # Revised statement precedence & superseded tagging
│   ├── financialCalculations.js  # Guarded YoY growth, margins, S1239 what-if comparison
│   ├── anomalyDetection.js       # Structured anomaly extraction & impact reporting
│   ├── timelineGenerator.js      # Chronological timeline, governance & debt summaries
│   └── formatters.js             # Display-only Indian INR, percentage, and date formatters
├── hooks/
│   └── useFilingsData.js         # Loads /data/filings.json and runs buildCompanyStory
├── components/
│   ├── common/                   # StatusBadge, StateMessage
│   ├── layout/                   # AppShell (responsive header, mobile menu, footer)
│   └── sections/                 # CompanyHero, KeyInsights, FinancialPerformance,
│                                 # CompanyJourney, DataQualityCentre, S1239WhatIfPanel,
│                                 # FilingExplorer
├── styles/                       # tokens.css, global.css, layout.css, components.css
└── tests/                        # Vitest unit & integration suite
docs/
├── dataset-analysis.md           # Full audit of every filing in public/data/filings.json
└── data-methodology.md           # Engineering specification of pipeline rules
```

---

## Setup Instructions

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Start the development server:**
   ```bash
   npm run dev
   ```
3. **Create a production build:**
   ```bash
   npm run build
   ```
4. **Preview the production build locally:**
   ```bash
   npm run preview
   ```

---

## Data Methodology

- **Zero Source Mutation:** `public/data/filings.json` is fetched read-only. Every raw field (`id`, `filed`, `unit`, `revenue`, `profit`, `note`) is preserved for auditability.
- **Integer INR Normalization:** Values in `rupees` (`1`), `lakhs` (`100,000`), and `crores` (`10,000,000`) are converted using decimal digit shifting (`convertToIntegerInr`) to eliminate floating-point precision drift.
- **Guarded Growth Rules:**
  - YoY revenue and profit percentage growth are suppressed (`N/A`) when the prior financial year is missing (`2020-21` missing → `2021-22` YoY suppressed).
  - Percentage profit growth is suppressed whenever either year has zero or negative profit (`2016-17 → 2017-18` loss-to-profit and `2018-19 → 2019-20` profit-to-loss), displaying directional INR swings instead.
  - Profit margin (`profit / revenue * 100`) returns `null` when revenue is zero or missing.

---

## Anomaly Handling

Every anomaly detected by `detectAnomalies` is surfaced in the **Data quality & observations** section:

1. **Duplicate Filing ID (`S1081`) & Mixed Date Format (`29/10/2019`):** Normalized to `2019-10-29`, consolidated for calculations so FY `2018-19` is not double-counted, and preserved in the Filing Explorer as `Duplicate (Merged)`.
2. **Revised Statement (`S1166` vs `S1171`):** `S1171` (`note: "Revised"`, `2022-12-15`) is used in the primary FY `2021-22` series while `S1166` (`2022-10-27`) remains visible in history as `Superseded by S1171`.
3. **Missing Financial Year (`2020-21`):** Represented as an explicit `null` gap on charts and timeline; prevents misleading 2-year interpolation.
4. **Suspected Unit Discrepancy (`S1239`, FY `2023-24`):** Preserved at its literal `lakhs` value (`₹8,91,000` revenue, `₹77,000` profit) in the official series, while an interactive **Unverified What-If Panel** compares it against a hypothetical `crores` interpretation (`₹8,91,00,000` revenue).
5. **Loan Chronology Inversion (`S1102` vs `S1190`):** `S1190` (`Loan repaid`, `2019-06-30`) predates `S1102` (`Loan registered`, `2020-01-20`) by 204 days. Neither date is altered; the conflict remains explicitly flagged.
6. **Sparse Annual Returns:** Shareholder counts are shown only for the 3 years (`2016-17`, `2017-18`, `2022-23`) with actual `Annual return` filings.

---

## Testing Instructions

Run the automated Vitest suite:

```bash
npm test
```

Watch mode during development:

```bash
npm run test:watch
```

Test coverage includes unit conversions, date normalization, `S1081` deduplication, `S1171`/`S1166` revision precedence, missing-year growth suppression, negative-profit transitions, `S1102`/`S1190` loan chronology detection, `S1239` what-if comparison, formatting utilities, and empty/invalid dataset handling.
