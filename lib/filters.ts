export type Row = {
  date: string;
  service: string;
  region: string;
  requests: number;
  errors: number;
  p95_ms: number | null;
  cost_usd: number | null;
};
export type Filters = {
  service?: string;
  from?: string;
  to?: string;
  search?: string;
};
export function validDate(s: string) {
  return (
    /^\d{4}-\d\d-\d\d$/.test(s) &&
    Number.isFinite(Date.parse(s)) &&
    new Date(s).toISOString().slice(0, 10) === s
  );
}
export function shift(date: string, n: number) {
  return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10);
}
export function dates(from: string, to: string) {
  const days: string[] = [];
  for (let d = from; d <= to; d = shift(d, 1)) days.push(d);
  return days;
}
export function filter<T extends Pick<Row, "date" | "service">>(
  rows: T[],
  { service, from, to, search }: Filters,
) {
  const term = search?.trim().toLowerCase();
  return rows.filter(
    (r) =>
      (!service || service === r.service) &&
      (!from || r.date >= from) &&
      (!to || r.date <= to) &&
      (!term || r.service.toLowerCase().includes(term)),
  );
}
