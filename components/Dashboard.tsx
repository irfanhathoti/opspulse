"use client";
import { useEffect, useState, useMemo, useRef } from "react";
import {
  Activity,
  Search,
  Database,
  RotateCcw,
  X,
  CalendarDays,
} from "lucide-react";
import type { Dataset } from "../lib/clean";
import { filter } from "../lib/filters";
import { aggregate } from "../lib/aggregate";
import { day } from "../lib/format";
import { Cards, Insights, ServiceTable } from "./Summary";
import { Trends } from "./Trends";
function Quality({ dataset }: { dataset: Dataset }) {
  const ref = useRef<HTMLDialogElement>(null),
    q = dataset.quality;
  return (
    <>
      <button className="quality" onClick={() => ref.current?.showModal()}>
        <Database size={16} />
        Data quality
      </button>
      <dialog ref={ref} aria-label="Dataset quality">
        <div className="flex justify-between items-center">
          <h2>Dataset quality</h2>
          <button aria-label="Close" onClick={() => ref.current?.close()}>
            <X size={20} />
          </button>
        </div>
        <p>
          Full dataset · {q.usableRecords} of {q.rawRecords} records used
        </p>
        <ul className="list-disc pl-5 space-y-3">
          <li>
            Exact duplicates removed · {q.duplicatesRemoved}. Out-of-order
            records sorted · {q.orderingIssues}.
          </li>
          {q.quarantinedRecords.map((r, i) => (
            <li key={i}>
              {day(r.date)} · {r.service} excluded. {r.reason}. No records
              reassigned.
            </li>
          ))}
          {q.missingObservations.map((r) => (
            <li key={r.date + r.service}>
              {day(r.date)} · {r.service} missing. Daily totals cover only
              reported services.
            </li>
          ))}
          <li>
            {q.missingLatency} unavailable latency values excluded only from
            latency averages. The average of daily P95s cannot recover a
            combined P95.
          </li>
          <li>
            Negative costs retained · {q.negativeCosts}. The source gives no
            reason for these amounts. Missing costs · {q.missingCost}.
          </li>
        </ul>
        <h2 className="mt-6">Alert criteria</h2>
        <p>
          An alert requires a rise of at least 0.5 percentage points and 50% in
          the weighted error rate between consecutive weeks. From zero, only the
          0.5-point threshold applies. Each week needs at least 6 reporting days
          and 10,000 requests.
        </p>
      </dialog>
    </>
  );
}
export default function Dashboard() {
  const [dataset, setDataset] = useState<Dataset>(),
    [error, setError] = useState(false),
    [attempt, retry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/usage", { signal: controller.signal })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.json();
      })
      .then(setDataset)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      });
    return () => controller.abort();
  }, [attempt]);
  return (
    <>
      <header>
        <div className="wrap flex items-center justify-between">
          <div className="brand">
            <span>
              <Activity size={23} strokeWidth={2.6} />
            </span>
            OpsPulse
          </div>
          {dataset && <Quality dataset={dataset} />}
        </div>
      </header>
      <main className="wrap">
        {dataset ? (
          <Overview dataset={dataset} />
        ) : error ? (
          <section role="alert" className="panel p-10 text-center">
            Couldn’t load usage data.{" "}
            <button
              onClick={() => {
                setError(false);
                retry(attempt + 1);
              }}
            >
              Retry
            </button>
          </section>
        ) : (
          <div role="status" className="animate-pulse">
            <p>Loading service metrics…</p>
            {[1, 2, 3].map((n) => (
              <div key={n} className="panel mt-5 h-36" />
            ))}
          </div>
        )}
      </main>
    </>
  );
}
function Overview({ dataset }: { dataset: Dataset }) {
  const { minDate, maxDate, services } = dataset.meta;
  const [service, setService] = useState(""),
    [search, setSearch] = useState(""),
    [from, setFrom] = useState(minDate),
    [to, setTo] = useState(maxDate);
  function select(s: string) {
    setService(s);
    setSearch("");
    window.scrollTo({ top: 0 });
  }
  function reset() {
    select("");
    setFrom(minDate);
    setTo(maxDate);
  }
  const invalid = !from || !to || from > to || from < minDate || to > maxDate;
  const { rows, stats } = useMemo(() => {
    const rows = invalid
      ? []
      : filter(dataset.data, { service, search, from, to });
    return { rows, stats: rows.length ? aggregate(rows, from, to) : null };
  }, [dataset, service, search, from, to, invalid]);
  const missing = filter(dataset.quality.missingObservations, {
    service,
    search,
    from,
    to,
  });
  return (
    <div className="grid gap-5 min-w-0">
      <div className="title">
        <h1>Operations overview</h1>
        <span>
          <CalendarDays size={15} />
          Data through {day(maxDate)}, {maxDate.slice(0, 4)}
        </span>
      </div>
      <section className="controls">
        <label className="find">
          <Search size={17} />
          <input
            type="search"
            placeholder="Search services"
            aria-label="Search services"
            value={search}
            onChange={(e) => {
              setService("");
              setSearch(e.target.value);
            }}
          />
        </label>
        <select
          aria-label="Service"
          value={service}
          onChange={(e) => select(e.target.value)}
        >
          <option value="">All Services</option>
          {services.map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <div className="dates">
          <input
            type="date"
            aria-label="From"
            min={minDate}
            max={maxDate}
            value={from}
            onChange={(e) => setFrom(e.target.value)}
          />
          <span>–</span>
          <input
            type="date"
            aria-label="To"
            min={minDate}
            max={maxDate}
            value={to}
            onChange={(e) => setTo(e.target.value)}
          />
        </div>
        <button onClick={reset}>
          <RotateCcw size={15} />
          Reset
        </button>
      </section>
      {!stats ? (
        <section className="panel p-12 text-center" role="status">
          {invalid
            ? "Choose an ordered range within " +
              minDate +
              " and " +
              maxDate +
              "."
            : missing.length
              ? missing.map(({ service, date }) => (
                  <p key={service + date}>
                    No usage data was reported for {service} on {day(date)}.
                    Missing observations are excluded from calculations.
                  </p>
                ))
              : "No records match these filters."}{" "}
          <button onClick={reset}>Reset filters</button>
        </section>
      ) : (
        <>
          <Cards
            stats={stats}
            adjustment={rows.reduce(
              (sum, r) => sum + Math.min(0, r.cost_usd ?? 0),
              0,
            )}
          />
          <Insights services={stats.services} select={select} />
          <div className="grid gap-3">
            <Trends days={stats.days} />
            {missing.length > 0 && (
              <small>
                Partial coverage ·{" "}
                {missing
                  .map((m) => m.service + " missing on " + day(m.date))
                  .join(", ")}
                . Totals include available records only.
              </small>
            )}
          </div>
          <ServiceTable services={stats.services} select={select} />
        </>
      )}
    </div>
  );
}
