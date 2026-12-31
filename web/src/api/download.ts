import type { Item } from "./client";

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
