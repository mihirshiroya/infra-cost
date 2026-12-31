export type Money = string | null;
export type Meta = {
  scan_id: number | null;
  state: string;
  stale: boolean;
  error: string | null;
  providers: Record<string, string>;
  last_success_at: string | null;
  simulated_date: string;
};
type Total = { spent: Money; projected: Money };
export type Summary = Total & {
  trend: { date: string; cost: string; cumulative: string }[];
  groups: Record<
    string,
    Record<string, Total & { count: number; share: string | null }>
  >;
  split: Record<string, Total>;
};
export type Item = {
  key: string;
  name: string;
  id: string;
  provider: string;
  team: string;
  region: string;
  type: string;
  sku: string;
  size: string;
  state: string;
  source: string;
  cost: Money;
  quantity: string | null;
  rate: Money;
  formula: string;
  unit: string;
  status: string;
};
export type Finding = {
  key: string;
  name: string;
  outcome: string;
  threshold: string;
  evidence: Record<string, string | boolean | null>[];
  missing: string[];
  action: string;
  risk: string;
  saving: Money;
};
export async function api<T>(
  path: string,
  body?: unknown,
  method = body ? "POST" : "GET",
): Promise<T & Meta> {
  const res = await fetch("/api/" + path, {
    method,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  if (!res.ok)
    throw Error(
      (await res.json().catch(() => null))?.detail || "Service unavailable",
    );
  return res.json();
}
export const cash = (value: Money) => (value === null ? "—" : "$" + value);

export type Budget = Total & {
  scope: string;
  amount: string;
  status: string | null;
  overrun: string | null;
};
export const displayName = (key: string) =>
  key === "aws" ? "AWS" : key[0].toUpperCase() + key.slice(1);
