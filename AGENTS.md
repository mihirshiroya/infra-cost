# InfraCost

InfraCost is a LOCAL, SIMULATED multi-cloud FinOps dashboard (AWS + Azure, emulated by Floci). It answers: what do
resources cost, which deserve review, would acting get us under budget?

Reading order
1. This file
2. PROGRESS.md (find the first unchecked task)
3. That step in docs/IMPLEMENTATION_PLAN.md
4. Part 4 of this PDF (PRD: the source of truth)
Priority on conflict: PRD > this file > plan. Report the conflict; do not silently pick.

Work loop
1. Work on ONE step at a time, in order. Never start a step while an earlier gate is unchecked.
2. Before coding, state the step number, files you will touch and the tests you will write.
3. Write tests with the code. Run the step's gate command.
4. Tick [x] in PROGRESS.md only after the check really passed. Add an evidence line (date, command, result, commit).
Never tick from reading code or from expectation.

5. Commit (step NN: summary), then stop and report. Wait for "continue".
If blocked: write BLOCKED: with the exact error in PROGRESS.md and ask. Do not fake, mock away, skip or weaken a test to
get a gate to pass. If later work breaks an earlier gate, untick it and fix it first.

Hard rules
• No real cloud accounts, credentials, endpoints, or ~/.aws / ~/.azure mounts.
• No Docker socket mount. No EC2/Azure Compute discovery (optional phase, out of scope).
• Never stop, delete or change a resource. Recommendations are advice only.
• No login, billing import, notifications, taxes, discounts, network fees, ML forecasting.
• Money is Decimal: TEXT in SQLite, string in JSON. No float, no SQL SUM on money, no money arithmetic in
TypeScript. Round only for display (ROUND_HALF_UP).

• Time comes from scenario.json (2026-04-16T00:00Z). Never use the wall clock for calculations (wall clock is allowed
for log and last scan timestamps only).

• Missing data stays null. Never turn it into 0. Never show a zero bill on failure.
• The scan path only READS from emulators. Only the seed module writes to them.
• Every screen shows: Simulation · USD · No live billing and the simulated date.
• Do not add libraries, services or features outside the plan without asking.

Numbers that must never drift
Check

Value

Resources / daily records

6 / 90

Month-to-date: AWS, Azure, total

59.00, 73.50, 132.50

Projected: AWS, Azure, total

118.00, 147.00, 265.00

Findings

AWS dev (idle), Azure archive (unattached) only

Savings: each, both

36.00, 3.00, 39.00

Preview with both selected

226.00

Check

Value

Global budget 250

Forecast over by 15.00

Never hardcode these in application code. They belong in test assertions only.
