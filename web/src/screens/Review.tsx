import { useState, useEffect } from "react";
import { api, cash, type Finding } from "../api/client";
import { Evidence } from "../components/Evidence";
import { displayName, type Budget } from "../api/client";
import { Icon } from "../components/Icon";
type Alert = {
  id: number;
  scope: string;
  status: string;
  acknowledged: number;
};

export function Review({
  page,
  id,
  run,
  busy,
  budgets,
}: {
  page: string;
  id: number;
  budgets: Budget[];
  busy: boolean;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [data, setData] = useState<{
    findings: Finding[];

    alerts: Alert[];
  }>();
  const [selected, select] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [previewError, setPreviewError] = useState("");
  const [result, setResult] = useState<{ estimate: string; savings: string }>();
  useEffect(() => {
    let active = true;
    Promise.all([
      api<{ findings: Finding[] }>("findings"),

      api<{ alerts: Alert[] }>("alerts"),
    ])
      .then(([f, a]) => {
        if ([f, a].some((x) => x.scan_id !== id))
          throw Error("Report changed. Refresh to continue.");
        if (active)
          setData({
            findings: f.findings,

            alerts: a.alerts,
          });
      })
      .catch((e) => setError(e.message));
    return () => {
      active = false;
    };
  }, [id]);
  useEffect(() => {
    let active = true;
    setResult(undefined);
    setPreviewError("");
    if (selected.length)
      api<{ estimate: string; savings: string }>("preview", {
        scan_id: id,
        keys: selected,
      })
        .then((r) => {
          if (active) setResult(r);
        })
        .catch((e) => {
          if (active) setPreviewError(e.message);
        });
    return () => {
      active = false;
    };
  }, [id, selected]);
  if (error) return <aside>{error}</aside>;
  if (!data) return <p>Loading…</p>;
  if (page === "Budgets")
    return (
      <>
        <h2>Active alerts</h2>
        {!data.alerts.length && <p>No active alerts</p>}
        {data.alerts.map((a) => (
          <aside key={a.id} className="line">
            <span>
              <Icon name="bell" size={16} />
              {displayName(a.scope)} ·{" "}
              {a.status === "Forecast over"
                ? "Projected to exceed budget"
                : a.status}
            </span>
            {a.acknowledged ? (
              <strong>Acknowledged</strong>
            ) : (
              <button
                disabled={busy}
                onClick={() => run(() => api("alerts/" + a.id + "/ack", {}))}
              >
                Acknowledge
              </button>
            )}
          </aside>
        ))}
        <h2 className="subheading">Monthly limits</h2>
        <p>
          Each limit applies to the full scope, regardless of inventory filters.
        </p>
        {["global", "aws", "azure"].map((scope) => {
          const budget = budgets.find((b) => b.scope === scope);
          return (
            <section className="budgetRow" key={scope}>
              <form
                className="line"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amount = new FormData(e.currentTarget).get("amount");
                  run(() => api("budgets/" + scope, { amount }, "PUT"));
                }}
              >
                <h3>{displayName(scope)}</h3>
                <span>
                  {budget?.status === "Forecast over"
                    ? "Forecast"
                    : (budget?.status ?? (budget ? "Incomplete" : "No limit"))}
                </span>
                {budget?.overrun &&
                  !budget.overrun.startsWith("-") &&
                  budget.overrun !== "0.00" && (
                    <strong className="warning">
                      {cash(budget.overrun)} over budget
                    </strong>
                  )}
                <div className="limit">
                  <label>
                    $
                    <input
                      name="amount"
                      aria-label={scope + " limit"}
                      required
                      inputMode="decimal"
                      pattern="[0-9]+([.][0-9]+)?"
                      defaultValue={budget?.amount}
                      placeholder="Set a limit"
                    />
                  </label>
                  <button disabled={busy} aria-label={"Save " + scope}>
                    Save
                  </button>
                </div>
              </form>
              {budget && (
                <div className="usage">
                  <div className="line">
                    <span>
                      {cash(budget.spent)} spent of {cash(budget.amount)}
                    </span>
                    <span>{cash(budget.projected)} projected</span>
                  </div>
                  {budget.spent !== null && (
                    <progress
                      aria-label={scope + " budget used"}
                      value={Number(budget.spent)}
                      max={Number(budget.amount)}
                    />
                  )}
                </div>
              )}
            </section>
          );
        })}
      </>
    );
  const flagged = data.findings.filter((f) => f.outcome === "flagged");
  return (
    <>
      <section className="hero preview" aria-live="polite">
        {result ? (
          <>
            <div>
              <span>Monthly savings</span>
              <b>{cash(result.savings)}</b>
            </div>
            <div>
              <span>New estimate</span>
              <strong>{cash(result.estimate)}</strong>
            </div>
            <p>
              {selected.length} selected. This preview leaves resources and
              alerts unchanged.
            </p>
          </>
        ) : (
          <>
            <h2>Preview savings</h2>
            <p>
              {previewError ||
                (selected.length
                  ? "Calculating the estimate…"
                  : "Select recommendations to see how they affect the next 30 days of spending.")}
            </p>
          </>
        )}
      </section>
      <h2 className="subheading">Recommendations</h2>
      {!flagged.length && <p>No flagged resources</p>}
      <div className="recommendations">
        {flagged.map((f) => (
          <section key={f.key}>
            <div className="line">
              <h3>
                <label>
                  <input
                    type="checkbox"
                    aria-label={"Select " + f.name}
                    disabled={f.saving === null}
                    checked={selected.includes(f.key)}
                    onChange={(e) =>
                      select(
                        e.target.checked
                          ? [...selected, f.key]
                          : selected.filter((k) => k !== f.key),
                      )
                    }
                  />{" "}
                  {f.name}
                </label>
              </h3>
              <strong className="good">{cash(f.saving)} / month</strong>
            </div>
            <p>{f.action}</p>
            <small>Risk · {f.risk}</small>
            <Evidence finding={f} />
          </section>
        ))}
      </div>
      {["insufficient_data", "healthy"].map((outcome) => (
        <section className="other" key={outcome}>
          <h3>{outcome === "healthy" ? "Healthy" : "Insufficient data"}</h3>
          {!data.findings.some((f) => f.outcome === outcome) && (
            <small>No resources in this group</small>
          )}
          {data.findings
            .filter((f) => f.outcome === outcome)
            .map((f) => (
              <details key={f.key}>
                <summary>{f.name}</summary>
                {f.missing.join(", ")}
                <Evidence finding={f} />
              </details>
            ))}
        </section>
      ))}
    </>
  );
}
