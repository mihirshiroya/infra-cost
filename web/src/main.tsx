import { Evidence } from "./components/Evidence";
import { Review } from "./screens/Review";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useRef } from "react";
import { Icon } from "./components/Icon";
import { Analytics, download } from "./components/Analytics";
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

function App() {
  const [filters, setFilters] = useState(initial);
  const [report, setReport] = useState<
    Meta & { summary: Summary; resources: Item[] }
  >();
  const [detail, setDetail] = useState<{ resource: Item; finding: Finding }>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [version, refresh] = useState(0);
  const [confirm, setConfirm] = useState(false);
  const [page, setPage] = useState("Overview");

  const [collapsed, toggle] = useState(false);
  const [drawer, openDrawer] = useState(false);
  const scroll = useRef<HTMLElement>(null);
  const pages = ["Overview", "Inventory", "Savings", "Budgets"];
  const navigate = (p: string) => {
    setConfirm(false);
    setPage(p);
    openDrawer(false);
    setDetail(undefined);
    scroll.current?.scrollTo(0, 0);
  };
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setDetail(undefined);
        openDrawer(false);
        setConfirm(false);
      }
      if ((e.ctrlKey || e.metaKey) && e.key === "k") {
        e.preventDefault();
        document.querySelector<HTMLInputElement>("#search")?.focus();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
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
      <div
        className={
          "shell " + (collapsed ? "compact " : "") + (drawer ? "open" : "")
        }
      >
        <div className="rail">
          <button
            className="logo"
            aria-label="InfraCost home"
            onClick={() => {
              setFilters(initial);
              navigate("Overview");
            }}
          >
            <Icon name="layers" size={26} />
          </button>
          <button title="Toggle sidebar" onClick={() => toggle(!collapsed)}>
            <Icon name="panel-left" />
          </button>
          <hr />
          <button title="Cloud inventory" onClick={() => navigate("Inventory")}>
            <Icon name="cloud" size={21} />
          </button>
          <button title="Budget alerts" onClick={() => navigate("Budgets")}>
            <Icon name="bell" size={20} />
          </button>
          <button
            title="Savings recommendations"
            onClick={() => navigate("Savings")}
          >
            <Icon name="piggy-bank" size={21} />
          </button>
          <span className="avatar">IC</span>
        </div>
        <header>
          <button
            className="mobile"
            aria-label="Navigation"
            onClick={() => openDrawer(!drawer)}
          >
            <Icon name="menu" />
          </button>
          <div className="crumb">
            InfraCost <span>/</span> <strong>{page}</strong>
          </div>
          <div className="search">
            <Icon name="search" />
            <input
              id="search"
              placeholder="Search resources…"
              aria-label="Search resources"
              value={filters.q}
              onChange={(e) => {
                if (page !== "Overview" && page !== "Inventory")
                  navigate("Inventory");
                setFilters({ ...filters, q: e.target.value });
              }}
            />
            <kbd>⌘ K</kbd>
          </div>
          <small>Simulation · USD · No live billing</small>
        </header>
        <nav>
          <h3>Workspace</h3>
          <button className="scan" disabled={busy} onClick={scan}>
            <Icon name="refresh-cw" size={16} />
            {busy ? "Working…" : "Scan now"}
          </button>
          {pages.map((p, i) => (
            <button
              key={p}
              aria-current={p === page ? "page" : undefined}
              onClick={() => navigate(p)}
            >
              <Icon
                name={
                  i === 0
                    ? "layout-dashboard"
                    : i === 1
                      ? "boxes"
                      : i === 2
                        ? "piggy-bank"
                        : "wallet"
                }
              />
              {p}
            </button>
          ))}
          <h4>Cloud providers</h4>
          {["aws", "azure"].map((p, i) => (
            <button
              key={p}
              className="branch"
              onClick={() => {
                setFilters({ ...initial, provider: p });
                navigate("Inventory");
              }}
            >
              <Icon name="cloud" />
              {i ? "Azure" : "AWS"}
            </button>
          ))}
          <h4>Teams</h4>
          {options.team.map((t) => (
            <button
              key={t}
              onClick={() => {
                setFilters({ ...initial, team: t });
                navigate("Inventory");
              }}
            >
              <span className={"team " + t}>{t[0]}</span>
              {t}
            </button>
          ))}
          <div className="foot">
            <button
              onClick={() => {
                openDrawer(false);
                scroll.current?.scrollTo(0, 0);
                setConfirm(true);
              }}
            >
              <Icon name="rotate-ccw" />
              Reset demo
            </button>
          </div>
        </nav>
        <main ref={scroll}>
          <div className="title">
            <Icon
              name={
                page === "Savings"
                  ? "piggy-bank"
                  : page === "Budgets"
                    ? "wallet"
                    : page === "Inventory"
                      ? "boxes"
                      : "chart-no-axes-combined"
              }
              size={22}
            />
            <h1>{page === "Overview" ? "Cost dashboard" : page}</h1>
            <small>
              <Icon name="calendar-days" size={16} />
              {report?.simulated_date ?? "2026-04-16"}
            </small>
          </div>
          <div className="content">
            {confirm && (
              <aside className="confirm">
                Restore April fixtures and clear scans, budgets and alerts?{" "}
                <button onClick={() => setConfirm(false)}>Cancel</button>
                <button
                  disabled={busy}
                  onClick={() =>
                    run(async () => {
                      await api("demo/reset", { confirm: "RESET" });
                      setConfirm(false);
                      setFilters(initial);
                      setPage("Overview");
                      await api("scans", {});
                    })
                  }
                >
                  Confirm reset
                </button>
              </aside>
            )}
            <p className="status">
              Last successful scan ·{" "}
              {report?.last_success_at
                ? new Date(report.last_success_at).toLocaleString()
                : "None"}
              {" · "}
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
                  {(page === "Savings" || page === "Budgets") &&
                  report.scan_id ? (
                    <Review
                      key={report.scan_id + "-" + version}
                      page={page}
                      id={report.scan_id}
                      run={run}
                    />
                  ) : (
                    <>
                      {page === "Overview" && (
                        <Analytics
                          s={s}
                          filter={(key, value) => {
                            setFilters({ ...filters, [key]: value });
                            navigate("Inventory");
                          }}
                        />
                      )}
                      {page === "Inventory" && (
                        <div className="metrics inventorySummary">
                          <section className="hero">
                            <Icon name="circle-dollar-sign" />
                            Filtered spend<b>{cash(s.spent)}</b>
                          </section>
                          <section>
                            <Icon name="trending-up" />
                            Projected<b>{cash(s.projected)}</b>
                          </section>
                          <section>
                            <Icon name="users" />
                            Teams<b>{Object.keys(s.groups.team).length}</b>
                          </section>
                        </div>
                      )}
                      <div className="line">
                        <h2>Inventory · {report.resources.length}</h2>
                        <button
                          disabled={!report.resources.length}
                          onClick={() => download(report.resources)}
                        >
                          <Icon name="download" size={15} /> Export CSV
                        </button>
                      </div>
                      <div className="filters">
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
                      <section className="inventory">
                        {" "}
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
                                        api<{
                                          resource: Item;
                                          finding: Finding;
                                        }>(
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
                                  <td>
                                    <span className={"team " + r.team}>
                                      {r.team[0]}
                                    </span>{" "}
                                    {r.team}
                                  </td>
                                  <td>
                                    {r.size} · {r.type}
                                  </td>
                                  <td>
                                    <span className={"state " + r.state}>
                                      {r.state}
                                    </span>
                                  </td>
                                  <td>
                                    {r.cost === null ? r.status : cash(r.cost)}
                                  </td>
                                  <td>{r.source}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        {!report.resources.length && "No matching resources"}
                      </section>
                      {detail && (
                        <dialog
                          ref={(el) => {
                            if (el && !el.open) el.showModal();
                          }}
                          onCancel={() => setDetail(undefined)}
                        >
                          <button onClick={() => setDetail(undefined)}>
                            Close
                          </button>
                          <h2>{detail.resource.name}</h2>
                          {detail.resource.quantity ?? "—"}{" "}
                          {detail.resource.unit} · {cash(detail.resource.rate)}{" "}
                          rate
                          <p>
                            {detail.resource.formula} ={" "}
                            {cash(detail.resource.cost)}
                          </p>
                          <Evidence finding={detail.finding} />
                        </dialog>
                      )}
                    </>
                  )}
                </>
              )
            )}
          </div>
        </main>
      </div>{" "}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
