import { dates, validDate, type Row } from "./filters";
export function clean(raw: Row[]) {
  const spellings = new Map<string, number>();
  const seen = new Set<string>(),
    groups = new Map<string, Row[]>();
  const quality = {
    rawRecords: raw.length,
    usableRecords: 0,
    duplicatesRemoved: 0,
    orderingIssues: 0,
    missingLatency: 0,
    missingCost: 0,
    negativeCosts: 0,
    quarantinedRecords: [] as {
      date: string;
      service: string;
      reason: string;
    }[],
    missingObservations: [] as { date: string; service: string }[],
  };
  const reject = (r: Row, reason: string) =>
    quality.quarantinedRecords.push({
      date: r.date,
      service: r.service,
      reason,
    });
  raw.forEach((r, i) => {
    if (i && r.date < raw[i - 1].date) quality.orderingIssues++;
    if (
      !validDate(r.date) ||
      !r.service?.trim() ||
      !r.region?.trim() ||
      !Number.isSafeInteger(r.requests) ||
      !Number.isSafeInteger(r.errors) ||
      r.errors < 0 ||
      r.errors > r.requests
    ) {
      reject(r, "Invalid identity, date or counts");
      return;
    }
    const key = JSON.stringify([
      r.date,
      r.service,
      r.region,
      r.requests,
      r.errors,
      r.p95_ms,
      r.cost_usd,
    ]);
    if (seen.has(key)) {
      quality.duplicatesRemoved++;
      return;
    }
    seen.add(key);
    spellings.set(r.service, (spellings.get(r.service) ?? 0) + 1);
    const group = JSON.stringify([
      r.date,
      r.service.trim().toLowerCase(),
      r.region,
    ]);
    if (!groups.has(group)) groups.set(group, []);
    groups.get(group)!.push(r);
  });
  const data: Row[] = [];
  for (const group of groups.values()) {
    // Resolve a spelling collision only when one exact spelling uniquely dominates the history.
    const frequencies = group.map((r) => spellings.get(r.service)!);
    const best = Math.max(...frequencies);
    group.forEach((r, i) => {
      if (
        frequencies[i] !== best ||
        frequencies.indexOf(best) !== frequencies.lastIndexOf(best)
      ) {
        reject(r, "Conflicting service identity or values");
        return;
      }
      const p95_ms =
        Number.isFinite(r.p95_ms) && r.p95_ms! >= 0 ? r.p95_ms : null;
      const cost_usd = Number.isFinite(r.cost_usd) ? r.cost_usd : null;
      if (p95_ms === null) quality.missingLatency++;
      if (cost_usd === null) quality.missingCost++;
      else if (cost_usd < 0) quality.negativeCosts++;
      data.push({ ...r, p95_ms, cost_usd });
    });
  }
  data.sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.service.localeCompare(b.service) ||
      a.region.localeCompare(b.region),
  );
  quality.usableRecords = data.length;
  const services = [...new Set(data.map((r) => r.service))].sort();
  const minDate = data[0]?.date ?? "",
    maxDate = data.at(-1)?.date ?? "";
  const observed = new Set(data.map((r) => r.date + "|" + r.service));
  if (data.length)
    for (const date of dates(minDate, maxDate))
      for (const service of services)
        if (!observed.has(date + "|" + service))
          quality.missingObservations.push({ date, service });
  return {
    data,
    meta: { services, minDate, maxDate, totalRecords: data.length },
    quality,
  };
}
export type Dataset = ReturnType<typeof clean>;
