import { expect, test } from "vitest";
import { clean } from "../lib/clean";
import { totals, aggregate, compare } from "../lib/aggregate";
import { filter, shift } from "../lib/filters";
import { GET } from "../app/api/usage/route";
import raw from "../data/service-usage.json";
const base = raw[0],
  { data, quality, meta } = clean(raw);
test("missing cost makes the total unavailable", () => {
  expect(totals([base, { ...base, cost_usd: null }]).cost).toBeNull();
});
test.each([
  [100, 150, 10000, 6, true],
  [100, 149, 10000, 7, false],
  [500, 550, 10000, 7, false],
  [10, 20, 10000, 7, false],
  [0, 50, 10000, 7, true],
  [100, 200, 9999, 7, null],
  [100, 200, 10000, 5, null],
] as const)(
  "weekly errors %i to %i with %i requests and %i days",
  (before, after, traffic, count, expected) => {
    const rows = [before, after].flatMap((errors, week) =>
      Array.from({ length: count }, (_, i) => ({
        ...base,
        date: shift(base.date, 7 * week + i),
        requests: i === 0 ? traffic - 1000 * (count - 1) : 1000,
        errors: i === 0 ? errors : 0,
      })),
    );
    const result = compare(rows, base.date, shift(base.date, 13));
    expect(result?.worse ?? null).toBe(expected);
    if (result) {
      expect(result.multiple).toBe(before ? after / before : null);
      expect(result.recentStart).toBe(shift(base.date, 7));
      expect(result.previousEnd).toBe(shift(base.date, 6));
    }
  },
);
test("audit and coverage for supplied file", () => {
  expect(quality).toMatchObject({
    rawRecords: 241,
    usableRecords: 239,
    duplicatesRemoved: 1,
    missingLatency: 2,
    negativeCosts: 1,
    orderingIssues: 1,
    missingObservations: [{ service: "web-gateway", date: "2026-10-19" }],
  });
  expect(quality.quarantinedRecords.map((r) => r.service)).toEqual([
    "Payments-API",
  ]);
  expect(meta.services).toHaveLength(8);
});
test("baseline totals", () => {
  expect(totals(data)).toMatchObject({
    requests: 44229319,
    errors: 167518,
    cost: 16582.97,
  });
});
test("sort without mutation and remove exact copies", () => {
  const rows = [{ ...base, date: "2026-10-02" }, base, base];
  expect(clean(rows).data).toEqual([base, rows[0]]);
  expect(rows[0].date).toBe("2026-10-02");
});
test("conflicting counts quarantine both rows", () => {
  expect(clean([base, { ...base, errors: 0 }]).data).toHaveLength(0);
});
test("reject invalid dates and impossible counts", () => {
  expect(
    clean([
      { ...base, date: "2026-02-30" },
      { ...base, errors: -1 },
      { ...base, requests: 1 },
    ]).data,
  ).toEqual([]);
});
test("missing latency counts traffic and signed costs still sum", () => {
  expect(
    totals([
      { ...base, p95_ms: null, cost_usd: -0.1 },
      { ...base, cost_usd: 0.3 },
    ]),
  ).toMatchObject({ p95: base.p95_ms, requests: base.requests * 2, cost: 0.2 });
});
test("weight by traffic", () =>
  expect(
    totals([
      { ...base, requests: 100, errors: 10 },
      { ...base, requests: 9900, errors: 0 },
    ]).rate,
  ).toBe(0.1));
test("zero traffic yields no percentage", () =>
  expect(totals([{ ...base, requests: 0, errors: 0 }]).rate).toBeNull());
test("inclusive search and service with missing day", () => {
  const from = "2026-10-18",
    to = "2026-10-20";
  const rows = filter(data, {
    service: "web-gateway",
    search: "GATE",
    from,
    to,
  });
  expect(rows.map((r) => r.date)).toEqual([from, to]);
  expect(aggregate(rows, from, to).days[1].requests).toBeNull();
});
test("detect observed degradation", () => {
  const stats = aggregate(data, meta.minDate, meta.maxDate);
  expect(
    stats.services.filter((s) => s.trend?.worse).map((s) => s.name),
  ).toEqual(["search"]);
});
test("zero baseline and minimum coverage", () => {
  const rows = Array.from({ length: 14 }, (_, i) => ({
    ...base,
    date: shift(base.date, i),
    requests: 10000,
    errors: i < 7 ? 0 : 100,
  }));
  expect(compare(rows, base.date, rows[13].date)?.worse).toBe(true);
  expect(compare(rows.slice(2), base.date, rows[13].date)).toBeNull();
  expect(compare(rows, rows[1].date, rows[13].date)).toBeNull();
});
const api = (query: string) =>
  GET(new Request("http://localhost/api/usage?" + query));
test.each([
  "from=2026-02-30",
  "to=bad",
  "from=2026-10-02&to=2026-10-01",
  "service=unknown",
  "service=search&service=ledger",
  "invalid=true",
])("bad query %s", (q) => expect(api(q).status).toBe(400));
test("API filters, including empty results", async () => {
  expect(
    (await api("service=search&from=2026-10-30").json()).data,
  ).toHaveLength(1);
  expect((await api("to=2025-10-30").json()).data).toEqual([]);
});
