import raw from "../../../data/service-usage.json";
import { clean } from "../../../lib/clean";
import { filter, validDate } from "../../../lib/filters";
const dataset = clean(raw);
export function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const invalid = (message: string) =>
    Response.json(
      { error: { code: "INVALID_QUERY", message } },
      { status: 400 },
    );
  for (const [key, value] of params) {
    if (
      !["service", "from", "to"].includes(key) ||
      params.getAll(key).length !== 1
    )
      return invalid("Use service, from and to at most once each.");
    if (
      key === "service"
        ? !dataset.meta.services.includes(value)
        : !validDate(value)
    )
      return invalid(
        key === "service" ? "Unknown service." : "Use a valid YYYY-MM-DD date.",
      );
  }
  const filters = Object.fromEntries(params);
  if (filters.from > filters.to)
    return invalid("Start date must precede or equal end date.");
  const data = filter(dataset.data, filters);
  return Response.json({
    ...dataset,
    data,
    meta: { ...dataset.meta, totalRecords: data.length, filters },
  });
}
