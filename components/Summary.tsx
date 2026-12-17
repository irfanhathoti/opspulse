import {
  Activity,
  TriangleAlert,
  Wallet,
  ArrowRight,
  TrendingUp,
  CheckCircle2,
  Info,
} from "lucide-react";
import type { Stats } from "../lib/aggregate";
import { day, money, rate, num, short } from "../lib/format";
function Spark({ values }: { values: (number | null)[] }) {
  const valid = values.filter((v) => v !== null);
  if (valid.length < 2) return null;
  const min = Math.min(...valid),
    span = Math.max(...valid) - min || 1;
  return (
    <svg className="spark" viewBox="0 0 100 36" aria-hidden>
      <path
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        fill="none"
        strokeWidth="2"
        d={values
          .map((v, i) =>
            v === null
              ? ""
              : (values[i - 1] == null ? "M" : "L") +
                (2 + (96 * i) / (values.length - 1)) +
                "," +
                (33 - (29 * (v - min)) / span),
          )
          .join(" ")}
      />
    </svg>
  );
}
export function Cards({
  stats,
  adjustment,
}: {
  stats: Stats;
  adjustment: number;
}) {
  const { summary: s, days } = stats;
  return (
    <section className="grid gap-4 md:grid-cols-3">
      {(
        [
          {
            label: "Total Requests",
            icon: Activity,
            key: "requests",
            value: short(s.requests),
            detail: num(s.requests) + " requests",
          },
          {
            label: "Overall Error Rate",
            icon: TriangleAlert,
            key: "rate",
            value: rate(s.rate),
            detail: num(s.errors) + " errors",
          },
          {
            label: "Total Cost",
            icon: Wallet,
            key: "cost",
            value: money(s.cost),
            detail:
              s.cost === null
                ? "Incomplete cost data"
                : adjustment
                  ? "Includes " + money(adjustment) + " in negative entries"
                  : "USD · selected period",
          },
        ] as const
      ).map(({ icon: Icon, label, key, value, detail }) => (
        <article key={key} className={"panel card " + key}>
          <h3>
            <span>
              <Icon size={17} />
            </span>
            {label}
          </h3>
          <div className="flex items-center justify-between gap-2">
            <strong>{value}</strong>
            <Spark values={days.map((d) => d[key])} />
          </div>
          <small>{detail}</small>
        </article>
      ))}
    </section>
  );
}
type Props = Pick<Stats, "services"> & { select: (name: string) => void };
export function Insights({ services, select }: Props) {
  const warnings = services.flatMap(({ name, trend }) =>
    trend?.worse ? [{ name, trend }] : [],
  );
  const incomplete = services.filter((s) => !s.trend).length;
  return (
    <div className="grid gap-2">
      {warnings.map(({ name, trend }) => (
        <article className="alert" key={name}>
          <TrendingUp size={21} />
          <div>
            <b>
              {name} error rate{" "}
              {trend.multiple === null
                ? "rose from zero"
                : "rose to " +
                  trend.multiple.toFixed(1) +
                  "× its previous level"}
            </b>
            <p>
              {day(trend.previousStart)}–{day(trend.previousEnd)} ·{" "}
              {rate(trend.previous)} → {day(trend.recentStart)}–
              {day(trend.recentEnd)} · {rate(trend.recent)} (+
              {trend.change.toFixed(2)} percentage points).
            </p>
            <p>Check recent deployments, dependencies and error logs.</p>
          </div>
          <button onClick={() => select(name)}>
            View service <ArrowRight size={15} />
          </button>
        </article>
      ))}
      {!warnings.length && !incomplete && (
        <div className="message">
          <CheckCircle2 size={17} />
          No service crossed the error rate alert threshold.
        </div>
      )}
      {!!incomplete && (
        <div className="message">
          <Info size={16} />
          Insufficient history or traffic for {incomplete} of {services.length}{" "}
          services. Compare two 7-day periods with at least 6 days and 10,000
          requests each.
        </div>
      )}
    </div>
  );
}
export function ServiceTable({ services, select }: Props) {
  return (
    <section className="panel overflow-hidden">
      <h2 className="px-5 py-4">
        Service performance <small className="badge">{services.length}</small>
      </h2>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              {[
                "Service",
                "Requests",
                "Errors",
                "Error rate",
                "Avg. daily P95",
                "Cost",
                "7-day change",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {services.map((s) => (
              <tr key={s.name}>
                <td>
                  <button onClick={() => select(s.name)}>{s.name}</button>
                </td>
                <td>{num(s.requests)}</td>
                <td>{num(s.errors)}</td>
                <td>{rate(s.rate)}</td>
                <td>{s.p95 === null ? "—" : Math.round(s.p95) + " ms"}</td>
                <td>{money(s.cost)}</td>
                <td>
                  <span className={s.trend?.worse ? "warn" : ""}>
                    {s.trend
                      ? (s.trend.change > 0 ? "+" : "") +
                        s.trend.change.toFixed(3) +
                        " pp"
                      : "—"}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="foot">
        Change compares the latest 7 days with the prior 7 in percentage points.
        Daily P95 values are averaged over available days.
      </p>
    </section>
  );
}
