import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  api,
  cash,
  type Item,
  type Summary,
  type Finding,
  type Meta,
} from "./api/client";
import "./style.css";

const initial = { q: "", provider: "", type: "", team: "", state: "" };
const options = {
  provider: ["aws", "azure"],
  team: ["Core", "Labs"],
  type: ["compute", "disk"],
  state: ["running", "stopped", "deallocated", "attached", "detached"],
};

export function Evidence({ finding: f }: { finding: Finding }) {
  return (
    <>
      <h3>Seven-day evidence</h3>
      <p>{f.threshold}</p>
      {f.evidence.map((d) => (
        <div className="sample" key={String(d.date)}>
          {String(d.date)} ·{" "}
          {"hours" in d
            ? `${d.hours ?? "—"} h · CPU ${d.cpu_pct ?? "—"}% · ${d.network_mb ?? "—"} MB`
            : "provisioned_gb" in d
              ? `${d.provisioned_gb ?? "—"} GB · detached all day: ${d.unattached_all_day ?? "unknown"}`
              : "Missing"}
        </div>
      ))}
    </>
  );
}

function App() {
  const [filters, setFilters] = useState(initial);
  const [report, setReport] = useState<
    Meta & { summary: Summary; resources: Item[] }
  >();
  const [detail, setDetail] = useState<{ resource: Item; finding: Finding }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, refresh] = useState(0);
  const [page, setPage] = useState("Overview");
  const table = useRef<HTMLElement>(null);
  useEffect(() => {
    let current = true;
    const query = "?" + new URLSearchParams(filters);
    Promise.all([
      api<{ summary: Summary }>("summary" + query),
      api<{ resources: Item[] }>("resources" + query),
    ])
      .then(([s, r]) => {
        if (!current) return;
        if (s.scan_id !== r.scan_id) {
          refresh((v) => v + 1);
          return;
        }
        setReport({ ...s, resources: r.resources });
      })
      .catch((e) => current && setError(e.message));
    return () => {
      current = false;
    };
  }, [filters, version]);
  async function run(action: () => Promise<unknown>) {
    setError("");
    setBusy(true);
    setDetail(undefined);
    try {
      await action();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusy(false);
      refresh((v) => v + 1);
    }
  }
  const scan = () => run(() => api("scans", {}));
  const s = report?.summary;
  return (
    <>
      <header>
        <strong>
          <span>◈</span> InfraCost
        </strong>
        <nav>
          {["Overview", "Inventory"].map((p) => (
            <button
              className={p === page ? "active" : ""}
              key={p}
              onClick={() => {
                setPage(p);
                setTimeout(() =>
                  p === "Inventory"
                    ? table.current?.scrollIntoView({ behavior: "smooth" })
                    : window.scrollTo(0, 0),
                );
              }}
            >
              {p}
            </button>
          ))}
        </nav>
        <small>
          Simulation · USD · No live billing
          <br />
          {report?.simulated_date ?? "2026-04-16"}
        </small>
      </header>
      <main>
        <div className="line">
          <div>
            <label>APRIL 2026 / MULTI-CLOUD</label>
            <h1>Cost overview</h1>
          </div>
          <button disabled={busy} className="primary" onClick={scan}>
            {busy ? "Working…" : "↻  Scan now"}
          </button>
        </div>
        <p>
          Last successful scan ·{" "}
          {report?.last_success_at
            ? new Date(report.last_success_at).toLocaleString()
            : "None"}
          　
          {Object.entries(report?.providers ?? {})
            .map(([p, v]) => p.toUpperCase() + " " + v)
            .join(" · ")}
        </p>
        {(error || report?.error) && (
          <aside role="alert">
            {report?.stale && "Stale report · "}
            {error || report?.error} <button onClick={scan}>Retry</button>
          </aside>
        )}
        {!report ? (
          "Loading…"
        ) : report.state === "no_data" ? (
          <section>Run a scan to see simulated costs.</section>
        ) : (
          s && (
            <>
              <div className="filters">
                <input
                  placeholder="Search by name or ID"
                  value={filters.q}
                  onChange={(e) =>
                    setFilters({ ...filters, q: e.target.value })
                  }
                />
                {Object.entries(options).map(([key, values]) => (
                  <select
                    key={key}
                    aria-label={key}
                    value={filters[key as keyof typeof filters]}
                    onChange={(e) =>
                      setFilters({ ...filters, [key]: e.target.value })
                    }
                  >
                    <option value="">All {key}s</option>
                    {values.map((x) => (
                      <option key={x} value={x}>
                        {key === "provider" ? x.toUpperCase() : x}
                      </option>
                    ))}
                  </select>
                ))}
                <button onClick={() => setFilters(initial)}>
                  Clear filters
                </button>
              </div>
              {report.state !== "ready" && (
                <aside>{report.state} · Totals unavailable</aside>
              )}
              <div className="grid">
                <section className="hero">
                  Month to date<b>{cash(s.spent)}</b>Projected month end{" "}
                  <strong>{cash(s.projected)}</strong>
                </section>
                {Object.entries(s.split).map(([p, t]) => (
                  <section key={p}>
                    <label>{p.toUpperCase()}</label>
                    <b>{cash(t.spent)}</b>Projected {cash(t.projected)}
                  </section>
                ))}
              </div>
              <section>
                <h3>Daily spend · USD</h3>
                {s.trend.length > 0 && (
                  <ResponsiveContainer width="100%" height={175}>
                    <AreaChart
                      data={s.trend.map((d) => ({
                        ...d,
                        cost: Number(d.cost),
                      }))}
                    >
                      <CartesianGrid vertical={false} strokeDasharray="3 4" />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(d) => d.slice(-2)}
                      />
                      <YAxis width={38} />
                      <Tooltip />
                      <Area
                        dataKey="cost"
                        stroke="#087668"
                        strokeWidth={3}
                        fill="#c0eee3"
                        isAnimationActive={false}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                )}
              </section>
              <section ref={table}>
                <h2>Inventory · {report.resources.length}</h2>
                <div className="scroll">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Resource / ID",
                          "Provider",
                          "Region",
                          "Team",
                          "Size",
                          "State",
                          "Cost",
                          "Source",
                        ].map((x) => (
                          <th key={x}>{x}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {report.resources.map((r) => (
                        <tr key={r.key}>
                          <td>
                            <button
                              onClick={() =>
                                api<{ resource: Item; finding: Finding }>(
                                  "resources/" +
                                    r.key +
                                    "?scan_id=" +
                                    report.scan_id,
                                )
                                  .then(setDetail)
                                  .catch((e) => setError(e.message))
                              }
                            >
                              {r.name}
                            </button>
                            <small>{r.id}</small>
                          </td>
                          <td>{r.provider.toUpperCase()}</td>
                          <td>{r.region}</td>
                          <td>{r.team}</td>
                          <td>
                            {r.sku} · {r.type}
                          </td>
                          <td>{r.state}</td>
                          <td>{r.cost === null ? r.status : cash(r.cost)}</td>
                          <td>{r.source}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!report.resources.length && "No matching resources"}
              </section>
              {detail && (
                <dialog open>
                  <button onClick={() => setDetail(undefined)}>Close</button>
                  <h2>{detail.resource.name}</h2>
                  {detail.resource.quantity ?? "—"} {detail.resource.unit} ·{" "}
                  {cash(detail.resource.rate)} rate
                  <p>
                    {detail.resource.formula} = {cash(detail.resource.cost)}
                  </p>
                  <Evidence finding={detail.finding} />
                </dialog>
              )}
            </>
          )
        )}
      </main>
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
