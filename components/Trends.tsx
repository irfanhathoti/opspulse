import {
  AreaChart,
  Area,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ResponsiveContainer,
} from "recharts";
import type { Stats } from "../lib/aggregate";
import { day, num, short, rate } from "../lib/format";
export function Trends({ days }: Pick<Stats, "days">) {
  return (
    <section className="grid gap-4 lg:grid-cols-2">
      {(["requests", "rate"] as const).map((key) => {
        const traffic = key === "requests",
          color = traffic ? "#2563eb" : "#e65b37";
        return (
          <article className="panel chart min-w-0" key={key}>
            <h2>
              <span className="dot" style={{ background: color }} />
              {traffic ? "Daily requests" : "Daily error rate"}
            </h2>
            <div className="h-52">
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                <AreaChart
                  data={days}
                  margin={{ left: 1, right: 20, top: 12, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id={key} x1="0" x2="0" y1="0" y2="1">
                      <stop offset="0%" stopColor={color} stopOpacity=".19" />
                      <stop offset="100%" stopColor={color} stopOpacity=".01" />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke="#dce3ee"
                    strokeDasharray="4 4"
                  />
                  <XAxis
                    dataKey="date"
                    tickFormatter={day}
                    axisLine={false}
                    tickLine={false}
                    minTickGap={23}
                    interval="preserveStartEnd"
                    tickMargin={9}
                  />
                  <YAxis
                    axisLine={false}
                    tickLine={false}
                    width={54}
                    tickFormatter={(v) => (traffic ? short(v) : v + "%")}
                    domain={[0, "auto"]}
                  />
                  <Tooltip
                    content={({ active, payload, label }) =>
                      active && label ? (
                        <div className="panel p-3">
                          {day(String(label))} ·{" "}
                          <b>
                            {payload?.length
                              ? traffic
                                ? num(Number(payload[0].value))
                                : rate(Number(payload[0].value))
                              : "No data"}
                          </b>
                        </div>
                      ) : null
                    }
                  />
                  <Area
                    type="linear"
                    dataKey={key}
                    stroke={color}
                    strokeWidth={2.5}
                    fill={"url(#" + key + ")"}
                    isAnimationActive={false}
                    dot={
                      days.length <= 7 || days.some((d) => !d.coverage)
                        ? { r: 3, fill: color }
                        : false
                    }
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </article>
        );
      })}
    </section>
  );
}
