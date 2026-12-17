# OpsPulse

[Live dashboard](https://opspulse-eight.vercel.app) · [Usage API](https://opspulse-eight.vercel.app/api/usage)

A morning dashboard for eight services across October 1–30, 2026. Start with the error alert, choose **View service** to inspect the daily trend, then use **Reset** to compare all services. **Data quality** explains exclusions and alert thresholds.

## Key operational finding

The search service’s weighted error rate rose from 0.84% on October 17–23 to 2.70% on October 24–30, about 3.2 times its previous level. Start by checking deployments and dependency failures during that week. Usage data alone cannot establish the cause.

The dashboard uses 239 of 241 records after removing one duplicate and excluding one ambiguous service identity.

![OpsPulse dashboard](docs/overview.png)

## Local setup

Use Node.js 24 and npm. From the repository root run

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). No environment variables, database or external services are required.

| Command | Purpose |
| --- | --- |
| `npm test` | Vitest checks for data cleaning, metrics, filters, alert windows and API validation |
| `npm run lint` | ESLint with Next.js and TypeScript rules |
| `npm run build` | Production build and strict type checking |
| `npm start` | Serve a completed production build |

## Time budget and trade-offs

For the 60-minute brief, the priorities were accurate totals, a working API and a quick way to identify a deteriorating service. A static import keeps setup reproducible. Local filtering avoids network delays when switching services. Two weekly windows account for weekday patterns and make the warning easy to explain, though a weekly comparison can obscure a short incident. For a larger live feed, move aggregation to the server and calibrate alert thresholds per service.

## How it works

The Next.js App Router handler in `app/api/usage/route.ts` imports the original static JSON and prepares it once per server module instance. The dashboard requests the cleaned dataset on mount. With just 239 usable rows, applying the shared filters and aggregations locally keeps search responsive. Tailwind CSS handles layout, Lucide supplies icons and Recharts plots daily values.

### Usage API

`GET /api/usage?service=search&from=2026-10-24&to=2026-10-30`

All parameters are optional. Use an exact service name and inclusive YYYY-MM-DD bounds. In the dashboard, typing a case-insensitive search clears the selected service. Choosing a service clears the search. Both preserve the selected dates.

- **200** returns `data` (chronological rows), `meta` (applied filters, result count, available services and date bounds) and `quality` (full-file counts, quarantined identities and missing service-days). An empty selection returns an empty array.
- **400** returns `error.code` and `error.message` for invalid dates, reversed ranges, unknown services, repeated or unsupported keys.
- **405** applies to unsupported methods.

## Metric definitions

| Metric | Calculation |
| --- | --- |
| Total requests | Sum of available request counts |
| Overall and daily error rates | 100 × sum of errors / sum of requests for the relevant group. Zero traffic gives an unavailable rate. |
| Total cost | Sum of signed USD values in integer cents. Any unavailable cost makes the group total unavailable. |
| Avg. daily P95 | Arithmetic mean of reported daily P95 values. The source has one region per service. A combined percentile requires request-level data or mergeable distributions. |

For the full dataset the expected totals are 44,229,319 requests, 167,518 errors (about 0.38%) and $16,582.97.

### Worsening services

Compare the final seven calendar days of the selected range against the preceding seven. Each window requires six observed days and at least 10,000 requests. Flag a weighted error rate increase of at least 0.5 percentage points and at least 50% relative to the earlier rate. From a zero baseline only the absolute threshold applies. These thresholds are heuristics. Short ranges and sparse windows show insufficient history.

The table ranks flagged services first, followed by error rate. Its error rate covers the whole selection while the change column compares the two weeks.

## Data quality decisions

The original `data/service-usage.json` contains 241 records. Processing leaves 239 usable observations across 240 expected service-days.

- Remove identical seven-field duplicates, including the extra payments-api entry on October 12.
- Check same-day, same-region collisions with case and surrounding whitespace ignored. Keep only a uniquely most frequent spelling from the deduplicated history. Quarantine ties and conflicting values for the same spelling. On October 19, exclude Payments-API (588,035 requests) while retaining payments-api. Only the data owner can confirm the former's identity.
- Leave web-gateway missing on October 19. The all-service totals for that day are partial. No missing traffic is inferred. A service with no data for the entire selection is absent from the table.
- Omit unavailable latency for media-resize on October 5 and auth-api on October 15 from latency calculations alone.
- Retain the October 9 search entry of −$130.28. It may be a credit or an error. The source gives no basis to reverse or remove it.
- Reject impossible request/error counts and invalid dates or missing identities. Sort accepted rows chronologically, correcting one ordering inversion.

The spelling-frequency rule is a heuristic for this file. In production, validate service identities against an authoritative registry and ask the source owner to resolve conflicts before including quarantined observations.

## Deployment and limitations

Import the repo into Vercel using its Next.js preset or run `npx vercel --prod` from the root after verification. The JSON ships with the server function. Updating this historical snapshot requires rebuilding. There is no live ingestion, authentication or persistent storage. Only publish data suitable for public access.

