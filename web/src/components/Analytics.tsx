import { useState } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { type Summary, type Item, cash } from "../api/client";
import { Icon } from "./Icon";

const colors = ["#3678fa", "#ff893c", "#14b891", "#aa82e8"];
export function download(rows: Item[]) {
  const columns = [
    "name",
    "id",
    "provider",
    "team",
    "region",
    "size",
    "state",
    "cost",
    "status",
    "source",
  ] as const;
  const csv = [columns, ...rows.map((r) => columns.map((k) => r[k] ?? ""))]
    .map((row) =>
      row
        .map(
          (s) =>
            '"' + s.replace(/^[\s=+@-]/, "'$&").replaceAll('"', '""') + '"',
        )
        .join(","),
    )
    .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = "infracost-inventory.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function Analytics({
  s,
  filter,
}: {
  s: Summary;
  filter: (key: string, value: string) => void;
}) {
  const [group, groupBy] = useState("provider");
  const [mode, setMode] = useState("cumulative");
  const parts = Object.entries(s.groups[group]).map(([name, v]) => ({
    name,
    ...v,
    value: Number(v.spent),
  }));
  const providers = Object.entries(s.groups.provider);
  const points = s.trend.map((d) => ({
    ...d,
    value: Number(mode === "cost" ? d.cost : d.cumulative),
  }));
  return (
    <>
      <div className="tabs">
        {["provider", "team", "type"].map((g, i) => (
          <button key={g} aria-pressed={group === g} onClick={() => groupBy(g)}>
            <Icon name={i === 0 ? "cloud" : i === 1 ? "users" : "boxes"} />
            {["By provider", "By team", "By type"][i]}
          </button>
        ))}
      </div>
      <h2>Overview</h2>
      <div className="metrics">
        <section className="hero">
          <Icon name="circle-dollar-sign" size={25} />
          Month to date<b>{cash(s.spent)}</b>
          <small>Across {providers.length} cloud providers</small>
        </section>
        <section>
          <Icon name="trending-up" size={25} />
          Projected cost<b>{cash(s.projected)}</b>
          <small>Estimated month end</small>
        </section>
        <section>
          <Icon name="boxes" size={25} />
          Resources<b>{parts.reduce((n, p) => n + p.count, 0)}</b>
          <small>
            {Object.entries(s.groups.type)
              .map(([k, v]) => v.count + " " + k)
              .join("  ·  ") || "No matches"}
          </small>
        </section>
      </div>
      <h2>Cost analysis</h2>
      <div className="charts">
        <section>
          <div className="line">
            <h3>Spend trend</h3>
            <select
              aria-label="Trend"
              value={mode}
              onChange={(e) => setMode(e.target.value)}
            >
              <option value="cumulative">Cumulative</option>
              <option value="cost">Daily</option>
            </select>
          </div>
          <p>April · USD</p>
          {points.length ? (
            <ResponsiveContainer width="100%" height={206}>
              <AreaChart
                data={points}
                margin={{ left: -20, right: 14, top: 10 }}
              >
                <defs>
                  <linearGradient id="sky" x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor="#438afa" stopOpacity=".32" />
                    <stop offset="1" stopColor="#438afa" stopOpacity=".02" />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke="#eaeaea"
                  strokeDasharray="4 4"
                />
                <XAxis
                  dataKey="date"
                  tickFormatter={(d) => d.slice(-2)}
                  minTickGap={16}
                />
                <YAxis tickFormatter={(x) => "$" + x} />
                <Tooltip
                  formatter={(v) => ["$" + Number(v).toFixed(2), "Spend"]}
                />
                <Area
                  dataKey="value"
                  stroke="#3478fc"
                  strokeWidth={2.5}
                  fill="url(#sky)"
                  dot={{ r: 2, fill: "white" }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            "Trend unavailable"
          )}
        </section>
        <section>
          <h3>Spend by {group}</h3>
          <p>Month to date</p>
          <div className="ring">
            {parts.some((p) => p.share !== null) ? (
              <PieChart width={150} height={150}>
                <Pie
                  data={parts}
                  dataKey="value"
                  innerRadius={54}
                  outerRadius={70}
                  paddingAngle={3}
                  startAngle={90}
                  endAngle={-270}
                  cornerRadius={4}
                  isAnimationActive={false}
                >
                  {parts.map((p, i) => (
                    <Cell key={p.name} fill={colors[i % 4]} />
                  ))}
                </Pie>
              </PieChart>
            ) : null}
            <strong>{cash(s.spent)}</strong>
          </div>
          {parts.map((p, i) => (
            <button
              key={p.name}
              className="part"
              onClick={() => filter(group, p.name)}
            >
              <i style={{ background: colors[i % 4] }} />
              {p.name === "aws" ? "AWS" : p.name}
              <small>{p.share !== null ? p.share + "%" : "—"}</small>
              <strong>{cash(p.spent)}</strong>
              <Icon name="arrow-up-right" size={15} />
            </button>
          ))}
        </section>
      </div>
    </>
  );
}
