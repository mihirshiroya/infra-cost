import { useState, useEffect } from "react";
import { api, cash, type Finding } from "../api/client";
import { Evidence } from "../components/Evidence";
type Budget = {
  spent: string | null;
  projected: string | null;
  scope: string;
  amount: string;
  status: string | null;
  overrun: string | null;
};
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
}: {
  page: string;
  id: number;
  run: (fn: () => Promise<unknown>) => Promise<void>;
}) {
  const [data, setData] = useState<{
    findings: Finding[];
    budgets: Budget[];
    alerts: Alert[];
  }>();
  const [selected, select] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [result, setResult] = useState<{ estimate: string; savings: string }>();
  useEffect(() => {
    let active = true;
    Promise.all([
      api<{ findings: Finding[] }>("findings"),
      api<{ budgets: Budget[] }>("budgets"),
      api<{ alerts: Alert[] }>("alerts"),
    ])
      .then(([f, b, a]) => {
        if ([f, b, a].some((x) => x.scan_id !== id))
          throw Error("Report changed. Refresh to continue.");
        if (active)
          setData({
            findings: f.findings,
            budgets: b.budgets,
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
    if (selected.length)
      api<{ estimate: string; savings: string }>("preview", {
        scan_id: id,
        keys: selected,
      })
        .then((r) => {
          if (active) setResult(r);
        })
        .catch((e) => {
          if (active) setError(e.message);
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
            {a.scope.toUpperCase()} · {a.status}
            {a.acknowledged ? (
              <strong>Acknowledged</strong>
            ) : (
              <button
                onClick={() => run(() => api("alerts/" + a.id + "/ack", {}))}
              >
                Acknowledge
              </button>
            )}
          </aside>
        ))}
        <h2>Monthly limits</h2>
        {["global", "aws", "azure"].map((scope) => {
          const budget = data.budgets.find((b) => b.scope === scope);
          return (
            <section key={scope}>
              <form
                className="line"
                onSubmit={(e) => {
                  e.preventDefault();
                  const amount = new FormData(e.currentTarget).get("amount");
                  run(() => api("budgets/" + scope, { amount }, "PUT"));
                }}
              >
                <strong>{scope.toUpperCase()}</strong>
                <span>
                  {budget?.status ?? (budget ? "Incomplete" : "No limit")}
                </span>
                {budget?.overrun &&
                  !budget.overrun.startsWith("-") &&
                  budget.overrun !== "0.00" && (
                    <strong>{cash(budget.overrun)} over forecast limit</strong>
                  )}
                <input
                  name="amount"
                  aria-label={scope + " limit"}
                  required
                  inputMode="decimal"
                  pattern="[0-9]+([.][0-9]+)?"
                  defaultValue={budget?.amount}
                />
                <button>Save {scope}</button>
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
      <section className="hero">
        <h2>Next 30 days · what if?</h2>
        {result ? (
          <div>
            Monthly savings <b>{cash(result.savings)}</b>New estimate{" "}
            <strong>{cash(result.estimate)}</strong>
          </div>
        ) : (
          "Select recommendations to preview potential savings."
        )}
      </section>
      {!flagged.length && <p>No flagged resources</p>}
      <div className="recommendations">
        {flagged.map((f) => (
          <section key={f.key}>
            <div className="line">
              <h2>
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
              </h2>
              <strong>{cash(f.saving)} / month</strong>
            </div>
            <p className="risk">Risk · {f.risk}</p>
            {f.action}
            <Evidence finding={f} />
          </section>
        ))}
      </div>
      {["insufficient_data", "healthy"].map((outcome) => (
        <section key={outcome}>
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
