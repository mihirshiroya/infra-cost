import { Evidence } from "./components/Evidence";
import { Review } from "./screens/Review";
import { createRoot } from "react-dom/client";
import { useState, useEffect, useLayoutEffect, useRef } from "react";
import { Icon } from "./components/Icon";
import { lazy, Suspense } from "react";
import { download } from "./api/download";
import {
  api,
  cash,
  type Item,
  type Summary,
  type Finding,
  type Meta,
  type Budget,
  displayName,
} from "./api/client";
import "./style.css";

const Analytics = lazy(() => import("./components/Analytics"));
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
    Meta & { summary: Summary; resources: Item[]; budgets: Budget[] }
  >();
  const [detail, setDetail] = useState<{ resource: Item; finding: Finding }>();
  const [loadError, setLoadError] = useState("");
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
        if (drawer) requestAnimationFrame(() => menu.current?.focus());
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
  }, [drawer]);
  useEffect(() => {
    let current = true;
    const query = "?" + new URLSearchParams(filters);
    Promise.all([
      api<{ budgets: Budget[] }>("budgets"),
      api<{ summary: Summary }>("summary" + query),
      api<{ resources: Item[] }>("resources" + query),
    ])
      .then(([b, s, r]) => {
        if (!current) return;
        if (s.scan_id !== r.scan_id || s.scan_id !== b.scan_id) {
          refresh((v) => v + 1);
          return;
        }
        setLoadError("");
        setReport({ ...s, budgets: b.budgets, resources: r.resources });
      })
      .catch((e) => current && setLoadError(e.message));
    return () => {
      current = false;
    };
  }, [filters, version]);
  async function run(action: () => Promise<unknown>, refreshOnError = false) {
    setError("");
    setBusy(true);
    setDetail(undefined);
    try {
      await action();
      refresh((v) => v + 1);
    } catch (e) {
      setError(String(e));
      if (refreshOnError) refresh((v) => v + 1);
    } finally {
      setBusy(false);
    }
  }
  const requestScan = () => api("scans", {});
  const scan = () => run(requestScan, true);
  const s = report?.summary;
  const menu = useRef<HTMLButtonElement>(null);
  const mobileFirst = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (drawer) mobileFirst.current?.focus();
  }, [drawer]);
  useEffect(() => {
    const wide = matchMedia("(min-width:961px)");
    const closeMenu = () => {
      if (wide.matches) openDrawer(false);
    };
    wide.addEventListener("change", closeMenu);
    return () => wide.removeEventListener("change", closeMenu);
  }, []);
  const scoped = Object.values(filters).some(Boolean);
  const review = page === "Savings" || page === "Budgets";
  const navIcons = [
    "layout-dashboard",
    "boxes",
    "piggy-bank",
    "wallet",
  ] as const;
  const date = report?.simulated_date ?? "2026-04-16";
  const sourceNames = ["aws", "azure"];
  const showSource = (key: string, value: string) => {
    setFilters({ ...initial, [key]: value });
    navigate("Inventory");
  };
  const lastScan = report?.last_success_at;
  return (
    <div
      className={
        "shell " + (collapsed ? "compact " : "") + (drawer ? "open" : "")
      }
    >
      <a className="skip" href="#workspace">
        Skip to report
      </a>
      {drawer && <div className="scrim" onClick={() => openDrawer(false)} />}
      <nav aria-label="Workspace" id="sidebar">
        <div className="brand">
          <button
            className="home"
            title="InfraCost home"
            onClick={() => {
              setFilters(initial);
              navigate("Overview");
            }}
          >
            <Icon name="layers" size={26} />
            <span>InfraCost</span>
          </button>
          <button
            className="collapse"
            aria-label="Toggle sidebar"
            onClick={() => toggle(!collapsed)}
          >
            <Icon name="panel-left" size={17} />
          </button>
          <button
            className="mobile"
            aria-label="Close navigation"
            ref={mobileFirst}
            onClick={() => {
              openDrawer(false);
              requestAnimationFrame(() => menu.current?.focus());
            }}
          >
            <Icon name="x" />
          </button>
        </div>
        <div className="navBody">
          {pages.map((p, i) => (
            <button
              key={p}
              title={p}
              aria-current={p === page ? "page" : undefined}
              onClick={() => navigate(p)}
            >
              <Icon name={navIcons[i]} />
              <span>{p}</span>
            </button>
          ))}
          <h3>Cloud providers</h3>
          {sourceNames.map((p) => (
            <button
              key={p}
              title={displayName(p)}
              onClick={() => showSource("provider", p)}
            >
              <Provider name={p} />
              <span>{displayName(p)}</span>
              {report?.providers[p] && (
                <i
                  className={
                    report.providers[p] === "ok" ? "online" : "offline"
                  }
                  title={report.providers[p]}
                  aria-label={report.providers[p]}
                />
              )}
            </button>
          ))}
          <h3>Teams</h3>
          {options.team.map((t) => (
            <button key={t} title={t} onClick={() => showSource("team", t)}>
              <Team name={t} />
              <span>{t}</span>
            </button>
          ))}
        </div>
        <div className="foot">
          <div className="synced">
            <Icon name="clock" size={15} /> Last successful scan
            <small>
              {lastScan
                ? new Date(lastScan).toLocaleString("en-US", {
                    month: "short",
                    day: "numeric",
                    hour: "numeric",
                    minute: "2-digit",
                  })
                : "No scans yet"}
            </small>
          </div>
          <button
            title="Reset demo"
            onClick={() => {
              openDrawer(false);
              setConfirm(true);
            }}
          >
            <Icon name="rotate-ccw" size={17} />
            <span>Reset demo</span>
          </button>
        </div>
      </nav>
      <div className="work" inert={drawer}>
        <header>
          <button
            className="mobile"
            ref={menu}
            aria-controls="sidebar"
            aria-expanded={drawer}
            aria-label="Navigation"
            onClick={() => openDrawer(true)}
          >
            <Icon name="menu" />
          </button>
          <button
            className="expand"
            aria-label="Expand sidebar"
            onClick={() => toggle(false)}
          >
            <Icon name="panel-left" />
          </button>
          <div className="search">
            <Icon name="search" size={17} />
            <input
              id="search"
              type="search"
              aria-label="Search resources"
              placeholder="Search resources…"
              value={filters.q}
              onChange={(e) => {
                if (review) navigate("Inventory");
                setFilters({ ...filters, q: e.target.value });
              }}
            />
            <kbd>{navigator.platform.includes("Mac") ? "⌘" : "Ctrl"} K</kbd>
          </div>
          <div className="simulation">Simulation · USD · No live billing</div>
          <time dateTime={date}>
            <Icon name="calendar-days" size={16} />
            {new Date(date).toLocaleDateString("en-US", {
              day: "numeric",
              month: "short",
              year: "numeric",
              timeZone: "UTC",
            })}
          </time>
        </header>
        <main ref={scroll} tabIndex={-1} id="workspace">
          <div className="content">
            <div className="title">
              <h1>{page === "Overview" ? "Cost overview" : page}</h1>
              <button className="primary" disabled={busy} onClick={scan}>
                <Icon name="refresh-cw" size={16} />
                {busy ? "Working…" : "Scan now"}
              </button>
            </div>
            {confirm && (
              <Modal title="Reset demo?" close={() => setConfirm(false)}>
                <p>
                  This restores the April snapshots and clears saved scans,
                  budgets and alerts.
                </p>
                <div className="actions">
                  <button onClick={() => setConfirm(false)}>Cancel</button>
                  <button
                    className="danger"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await api("demo/reset", { confirm: "RESET" });
                        setFilters(initial);
                        navigate("Overview");
                        await requestScan();
                      }, true)
                    }
                  >
                    Confirm reset
                  </button>
                </div>
              </Modal>
            )}
            {loadError && (
              <aside role="alert">
                {loadError}
                <button onClick={() => refresh((v) => v + 1)}>Reload</button>
              </aside>
            )}
            {(error || report?.error) && (
              <aside role="alert">
                {report?.stale && "Stale report · "}
                {error || report?.error} <button onClick={scan}>Retry</button>
              </aside>
            )}
            {!report ? (
              error || loadError ? null : (
                <p role="status">Loading report…</p>
              )
            ) : report.state === "no_data" ? (
              <section className="empty">
                <Icon name="database" size={28} />
                <h2>No scans yet</h2>Scan to see your simulated costs.
              </section>
            ) : (
              s &&
              (review && report.scan_id ? (
                <Review
                  key={report.scan_id + "-" + version}
                  page={page}
                  id={report.scan_id}
                  run={run}
                  budgets={report.budgets}
                  busy={busy}
                />
              ) : (
                <>
                  {report.state !== "ready" && (
                    <aside>{report.state} · Totals unavailable</aside>
                  )}
                  {scoped && (
                    <div className="scope">
                      Filtered by{" "}
                      {Object.entries(filters)
                        .filter(([, v]) => v)
                        .map(([k, v]) => (
                          <button
                            key={k}
                            onClick={() => setFilters({ ...filters, [k]: "" })}
                          >
                            {k === "q" ? v : displayName(v)}{" "}
                            <Icon name="x" size={14} />
                          </button>
                        ))}
                    </div>
                  )}
                  {page === "Overview" ? (
                    <Suspense fallback={<p role="status">Loading charts…</p>}>
                      <Analytics
                        s={s}
                        filtered={scoped}
                        budget={report.budgets.find(
                          (b) => b.scope === "global",
                        )}
                        openBudget={() => navigate("Budgets")}
                        filter={(key, value) => {
                          setFilters({ ...filters, [key]: value });
                          navigate("Inventory");
                        }}
                      />
                    </Suspense>
                  ) : (
                    <div className="numbers inventorySummary">
                      <div className="hero">
                        <span>Month to date</span>
                        <b>{cash(s.spent)}</b>
                      </div>
                      <div>
                        <span>Projected month end</span>
                        <b>{cash(s.projected)}</b>
                      </div>
                    </div>
                  )}
                  <div className="line inventoryHeading">
                    <h2>
                      Resources <span>{report.resources.length}</span>
                    </h2>
                    <button
                      disabled={!report.resources.length}
                      onClick={() => download(report.resources)}
                    >
                      <Icon name="download" size={15} />
                      Export CSV
                    </button>
                  </div>
                  <div className="filters">
                    {Object.entries(options).map(([key, values]) => (
                      <label key={key}>
                        <select
                          aria-label={key}
                          value={filters[key as keyof typeof filters]}
                          onChange={(e) =>
                            setFilters({ ...filters, [key]: e.target.value })
                          }
                        >
                          <option value="">All {key}s</option>
                          {values.map((x) => (
                            <option key={x} value={x}>
                              {displayName(x)}
                            </option>
                          ))}
                        </select>
                        <Icon name="chevron-down" size={14} />
                      </label>
                    ))}
                    <button
                      disabled={!scoped}
                      onClick={() => setFilters(initial)}
                    >
                      Clear filters
                    </button>
                  </div>
                  <div className="scroll">
                    <table>
                      <thead>
                        <tr>
                          {[
                            "Resource",
                            "Provider",
                            "Region",
                            "Team",
                            "Size",
                            "State",
                            "Source",
                            "Cost",
                          ].map((h) => (
                            <th key={h}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {report.resources.map((r) => (
                          <tr key={r.key}>
                            <td>
                              <div className="resource">
                                <Icon
                                  name={
                                    r.type === "disk" ? "hard-drive" : "server"
                                  }
                                  size={18}
                                />
                                <div>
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
                                </div>
                              </div>
                            </td>
                            <td>
                              <Provider name={r.provider} />{" "}
                              {displayName(r.provider)}
                            </td>
                            <td>{r.region}</td>
                            <td>
                              <Team name={r.team} /> {r.team}
                            </td>
                            <td>
                              {r.size} · {r.type}
                            </td>
                            <td>
                              <span className={"state " + r.state}>
                                {displayName(r.state)}
                              </span>
                            </td>
                            <td>{r.source}</td>
                            <td>{r.cost === null ? r.status : cash(r.cost)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {!report.resources.length && (
                      <p className="empty">
                        No matching resources. Try clearing the filters.
                      </p>
                    )}
                  </div>
                  {detail && (
                    <Modal
                      title={detail.resource.name}
                      close={() => setDetail(undefined)}
                    >
                      <p>
                        {detail.resource.id} · {detail.resource.region} ·{" "}
                        {detail.resource.team}
                      </p>
                      <div className="detailCost">
                        <b>{cash(detail.resource.cost)}</b>
                        {detail.resource.quantity ?? "—"} {detail.resource.unit}{" "}
                        at {cash(detail.resource.rate)}
                        <small>{detail.resource.formula}</small>
                      </div>
                      <Evidence finding={detail.finding} />
                    </Modal>
                  )}
                </>
              ))
            )}
          </div>
        </main>
      </div>
    </div>
  );
}

function Provider({ name }: { name: string }) {
  return (
    <span aria-hidden="true" className={"provider " + name}>
      <Icon name="cloud" size={17} />
    </span>
  );
}
function Team({ name }: { name: string }) {
  return (
    <em aria-hidden="true" className={"team " + name}>
      {name[0]}
    </em>
  );
}
function Modal({
  title,
  close,
  children,
}: {
  title: string;
  close: () => void;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    const previous = document.activeElement as HTMLElement;
    dialog.showModal();
    return () => {
      dialog.close();
      previous?.focus({ preventScroll: true });
    };
  }, []);
  return (
    <dialog aria-labelledby="dialogTitle" ref={ref} onCancel={close}>
      <div className="line">
        <h2 id="dialogTitle">{title}</h2>
        <button aria-label="Close" onClick={close}>
          <Icon name="x" />
        </button>
      </div>
      {children}
    </dialog>
  );
}

createRoot(document.getElementById("root")!).render(<App />);
