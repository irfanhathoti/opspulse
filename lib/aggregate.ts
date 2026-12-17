import { dates, shift, type Row } from "./filters";
export function totals(rows: Row[]) {
  let requests = 0,
    errors = 0,
    cents = 0,
    latency = 0,
    count = 0;
  for (const r of rows) {
    requests += r.requests;
    errors += r.errors;
    if (r.cost_usd !== null) cents += Math.round(r.cost_usd * 100);
    if (r.p95_ms !== null) {
      latency += r.p95_ms;
      count++;
    }
  }
  return {
    requests,
    errors,
    rate: requests ? (errors / requests) * 100 : null,
    cost: rows.some((r) => r.cost_usd === null) ? null : cents / 100,
    p95: count ? latency / count : null,
  };
}
export function compare(rows: Row[], from: string, to: string) {
  if (shift(to, -13) < from) return null;
  function windowRate(offset: number) {
    const subset = rows.filter(
      (r) => r.date >= shift(to, offset - 6) && r.date <= shift(to, offset),
    );
    const summary = totals(subset);
    return new Set(subset.map((r) => r.date)).size >= 6 &&
      summary.requests >= 10000
      ? summary.rate
      : null;
  }
  const previous = windowRate(-7),
    recent = windowRate(0);
  if (previous === null || recent === null) return null;
  const change = recent - previous;
  return {
    previous,
    recent,
    change,
    worse: change >= 0.5 && recent >= previous * 1.5,
  };
}
export function aggregate(rows: Row[], from: string, to: string) {
  const byDay = Object.groupBy(rows, (r) => r.date),
    byService = Object.groupBy(rows, (r) => r.service);
  const days = dates(from, to).map((date) => {
    const group = byDay[date];
    return {
      date,
      ...(group ? totals(group) : { requests: null, rate: null, cost: null }),
      coverage: group?.length ?? 0,
    };
  });
  const services = Object.entries(byService)
    .map(([name, group]) => ({
      name,
      ...totals(group!),
      trend: compare(group!, from, to),
    }))
    .sort(
      (a, b) =>
        Number(!!b.trend?.worse) - Number(!!a.trend?.worse) ||
        (b.rate ?? -1) - (a.rate ?? -1),
    );
  return { summary: totals(rows), days, services };
}
export type Stats = ReturnType<typeof aggregate>;
