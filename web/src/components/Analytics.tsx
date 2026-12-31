import { useState } from "react";
import {
  Area,
  ComposedChart,
  Bar,
  ReferenceDot,
  ReferenceLine,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { type Summary, displayName, cash, type Budget } from "../api/client";

const colors = ["#2965df", "#21ab90", "#e89231", "#748697"];
function Trend({ s, daily }: { s: Summary; daily: boolean }) {
  const end = s.trend.length;
  if (!end || s.projected === null)
    return (
      <p className="empty">A forecast needs complete usage and pricing.</p>
    );
  const points = s.trend.map((d, i) => ({
    day: i + 1,
    actual: Number(daily ? d.cost : d.cumulative),
    forecast: i + 1 === end ? Number(d.cumulative) : null,
  }));
  const [year, month] = s.trend[0].date.split("-").map(Number);
  const last = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const ticks = Array.from(
    new Set([1, 5, 10, end, ...(daily ? [] : [20, 25, last])]),
  )
    .filter((day) => day <= (daily ? end : last))
    .sort((a, b) => a - b);
  const monthName = new Date(s.trend[0].date).toLocaleString("en-US", {
    month: "short",
    timeZone: "UTC",
  });
  const data = daily
    ? points
    : [...points, { day: last, actual: null, forecast: Number(s.projected) }];
  return (
    <div
      className="trend"
      aria-label={
        daily ? "Daily costs" : "Actual spend and month-end projection"
      }
    >
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart
          data={data}
          margin={{ left: 0, right: 18, top: 12, bottom: 0 }}
        >
          <defs>
            <linearGradient id="blueFill" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#3976ff" stopOpacity=".2" />
              <stop offset="1" stopColor="#3976ff" stopOpacity=".01" />
            </linearGradient>
            <pattern
              id="hatch"
              patternUnits="userSpaceOnUse"
              width="7"
              height="7"
              patternTransform="rotate(35)"
            >
              <path
                d="M0 0V7"
                stroke="#386bdc"
                strokeOpacity=".2"
                strokeWidth="2"
              />
            </pattern>
          </defs>
          <CartesianGrid
            vertical={false}
            stroke="#e6eaf0"
            strokeDasharray="3 4"
          />
          <XAxis
            dataKey="day"
            type={daily ? "category" : "number"}
            domain={["dataMin", "dataMax"]}
            ticks={ticks}
            tickFormatter={(v) => monthName + " " + v}
            minTickGap={10}
            interval="preserveStartEnd"
            tickMargin={10}
            height={34}
          />
          <YAxis
            tickFormatter={(v) => "$" + v}
            width={45}
            tickMargin={6}
            tickCount={5}
          />
          <Tooltip
            cursor={{ stroke: "#98abc4", fill: "#ebf1ff" }}
            labelFormatter={(v) => monthName + " " + v}
            formatter={(v, name) => [
              cash(Number(v).toFixed(2)),
              name === "actual" ? "Spend" : "Projection",
            ]}
          />
          {daily ? (
            <Bar
              dataKey="actual"
              fill="#2965df"
              radius={[4, 4, 0, 0]}
              maxBarSize={32}
              isAnimationActive={false}
            />
          ) : (
            <>
              <Area
                dataKey="actual"
                stroke="#2965df"
                strokeWidth={2.6}
                fill="url(#blueFill)"
                isAnimationActive={false}
              />
              <Area
                dataKey="forecast"
                stroke="#2965df"
                strokeWidth={2}
                strokeDasharray="5 5"
                fill="url(#hatch)"
                isAnimationActive={false}
              />
              <ReferenceLine x={end} stroke="#a9b4c8" strokeDasharray="3 4" />
              <ReferenceDot
                x={end}
                y={points[end - 1].actual}
                r={5}
                fill="#2965df"
                stroke="white"
                strokeWidth={2}
              />
            </>
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function Analytics({
  s,
  filter,
  budget,
  openBudget,
  filtered,
}: {
  s: Summary;
  filter: (key: string, value: string) => void;
  budget?: Budget;
  openBudget: () => void;
  filtered: boolean;
}) {
  const [group, groupBy] = useState("provider");
  const [daily, setDaily] = useState(false);
  const [hover, highlight] = useState<number>();
  const parts = Object.entries(s.groups[group]).map(([name, v]) => ({
    name,
    ...v,
    value: v.spent === null ? null : Number(v.spent),
  }));
  const total = parts.reduce((n, p) => n + p.count, 0);
  const active = hover === undefined ? undefined : parts[hover];
  return (
    <div className="metrics">
      <section className="runway">
        <div className="line">
          <h2>Spend trend</h2>
          <div className="switch">
            <button aria-pressed={!daily} onClick={() => setDaily(false)}>
              Cumulative
            </button>
            <button aria-pressed={daily} onClick={() => setDaily(true)}>
              Daily
            </button>
          </div>
        </div>
        <div className="numbers">
          <div className="hero">
            <span>Month to date</span>
            <b>{cash(s.spent)}</b>
          </div>
          <div>
            <span>Projected month end</span>
            <b>{cash(s.projected)}</b>
          </div>
        </div>
        {total ? (
          <Trend s={s} daily={daily} />
        ) : (
          <p className="empty">No resources match these filters.</p>
        )}
        {filtered ? (
          <div className="note">
            Showing filtered spend. Budgets cover the full scope.
          </div>
        ) : (
          <button className="budgetLink" onClick={openBudget}>
            <span>
              Monthly budget{" "}
              <strong>{budget ? cash(budget.amount) : "Set a limit"}</strong>
            </span>
            {budget && (
              <span
                className={budget.status === "On track" ? "good" : "warning"}
              >
                {budget.status === "Forecast over" && budget.overrun
                  ? cash(budget.overrun) + " over budget"
                  : (budget.status ?? "Incomplete")}
              </span>
            )}
          </button>
        )}
      </section>
      <section className="distribution">
        <h2>Cost breakdown</h2>
        <div className="switch">
          {["provider", "team", "type"].map((g) => (
            <button
              key={g}
              aria-pressed={group === g}
              onClick={() => {
                highlight(undefined);
                groupBy(g);
              }}
            >
              By {g}
            </button>
          ))}
        </div>
        <div className="ring">
          {parts.some((p) => p.share !== null) && (
            <PieChart width={182} height={182}>
              <Pie
                data={parts}
                dataKey="value"
                innerRadius={65}
                outerRadius={86}
                startAngle={90}
                endAngle={-270}
                paddingAngle={2}
                cornerRadius={3}
                isAnimationActive={false}
                onMouseEnter={(_, i) => highlight(i)}
                onMouseLeave={() => highlight(undefined)}
                onClick={(_, i) => filter(group, parts[i].name)}
              >
                {parts.map((p, i) => (
                  <Cell
                    key={p.name}
                    fill={colors[i % colors.length]}
                    fillOpacity={!active || active === p ? 1 : 0.35}
                  />
                ))}
              </Pie>
            </PieChart>
          )}
          <div>
            <b>{active ? active.count : total}</b>
            <small>
              {active
                ? displayName(active.name)
                : total === 1
                  ? "Resource"
                  : "Resources"}
            </small>
          </div>
        </div>
        {parts.map((p, i) => (
          <button
            key={p.name}
            className="part"
            onMouseEnter={() => highlight(i)}
            onMouseLeave={() => highlight(undefined)}
            onFocus={() => highlight(i)}
            onBlur={() => highlight(undefined)}
            onClick={() => filter(group, p.name)}
          >
            <i style={{ background: colors[i % colors.length] }} />
            {displayName(p.name)}
            <small>{p.share === null ? "—" : p.share + "%"}</small>
            <strong>{cash(p.spent)}</strong>
          </button>
        ))}
      </section>
    </div>
  );
}
