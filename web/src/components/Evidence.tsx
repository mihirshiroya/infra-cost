import { type Finding } from "../api/client";

export function Evidence({ finding: f }: { finding: Finding }) {
  const disk = f.evidence.some((d) => "provisioned_gb" in d);
  const metric = (value: unknown, unit: string) =>
    value == null ? "—" : value + unit;
  return (
    <div className="evidence">
      <h3>Seven-day evidence</h3>
      <p>{f.threshold}</p>
      <table>
        <thead>
          <tr>
            <th>Date</th>
            {disk ? (
              <>
                <th>Storage</th>
                <th>Detached all day</th>
              </>
            ) : (
              <>
                <th>Hours</th>
                <th>CPU</th>
                <th>Network</th>
              </>
            )}
          </tr>
        </thead>
        <tbody>
          {f.evidence.map((d) => (
            <tr className="sample" key={String(d.date)}>
              <td>
                {new Date(String(d.date)).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  timeZone: "UTC",
                })}
              </td>
              {disk ? (
                <>
                  <td>{metric(d.provisioned_gb, " GB")}</td>
                  <td>
                    {d.unattached_all_day == null
                      ? "—"
                      : d.unattached_all_day
                        ? "Yes"
                        : "No"}
                  </td>
                </>
              ) : (
                <>
                  <td>{metric(d.hours, "")}</td>
                  <td>{metric(d.cpu_pct, "%")}</td>
                  <td>{metric(d.network_mb, " MB")}</td>
                </>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
