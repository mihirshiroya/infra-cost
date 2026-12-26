import { type Finding } from "../api/client";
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
