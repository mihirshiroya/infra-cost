# Product requirements

Your original PRD pages follow. Its older implementation plan is replaced by Part 2.

InfraCost / MULTI-CLOUD FINOPS

LOCAL MVP

•

FLOCI

Product requirements
Product requirements · Local MVP · v1

Product decision
Build a local dashboard where an engineer can answer three questions in one session. What do our simulated
AWS and Azure resources cost? Which resources deserve review? Would acting on those findings bring us
under budget?
Use Floci for AWS and Floci AZ for Azure. Store dummy AWS inventory in local S3 and dummy Azure
inventory in local Blob Storage. This first version reads inventory snapshots, so no virtual machines need to
run. Direct discovery through EC2 and Azure Compute is an optional second phase. All usage, rates and
budgets are fictional. Every screen must display Simulation · USD · No live billing and the simulated date.

Users and workflow
• A platform engineer filters inventory by team, opens a flagged machine and checks seven days of evidence
before deciding whether to investigate.
• A FinOps analyst compares provider totals, sets a monthly budget and previews potential savings.
• A demo facilitator resets the scenario, changes one input and repeats the scan to demonstrate cause and
effect.
One local workspace, one dummy account and subscription, no login. Exclude live credentials, billing imports,
external notifications, automatic shutdown or deletion, taxes, discounts, network fees and production
forecasting.

Required behavior
Area

User experience

Acceptance test

Inventory

Show AWS EC2 and EBS alongside Azure
VMs and managed disks. Include name, ID,
provider, region, team, size, state, cost and
source. Search by name or ID and combine
provider, team, type and state filters.

A repeated scan keeps six distinct rows. AWS
plus disk returns one row. Clearing filters
restores six.

Cost

Show estimated month-to-date cost, projected
month-end cost, daily trend and provider
breakdown. Opening a row reveals quantity,
unit, rate and formula.

Provider totals equal the overview. Filters
update charts and rows together. Unknown
prices show “Unpriced” and mark totals
incomplete.

Waste

List idle machines and unattached disks with
dates, measured values and rule thresholds.
Distinguish missing evidence from healthy
usage.

The baseline flags exactly two resources.
Removing one required CPU sample removes
that idle finding and shows “Insufficient data”.

Budgets

Create or edit one positive monthly USD limit
per scope, either global, AWS or Azure. Show
in-app alerts and allow acknowledgement.

A repeated scan creates no duplicate alerts.
Acknowledgement persists while the condition
stays active. Dashboard filters never change
budget scope.

Recommendations

Rank by monthly savings, explain risk and
provide a review checklist. Allow selection for
a what-if calculation.

Selecting both baseline findings reduces the
next full month estimate by $39. No resource
state changes.

Reliability

Show last successful scan and provider
status. Offer retry and a confirmed demo
reset.

When Azure fails, retain the last complete
report with a stale warning. First-run failure
shows an error instead of a zero bill.

Product requirements

/

Simulated AWS and Azure

1 / 2

InfraCost / MULTI-CLOUD FINOPS

LOCAL MVP

•

FLOCI

Cost model and demo
Calculation rules
Use completed UTC days and decimal arithmetic. Sum unrounded charges before displaying cents. Lock the
demo clock at April 16, 2026, 00:00 UTC, giving 15 completed days in a 30-day month.
• Compute cost equals billable running hours × fictional hourly rate. Stopped or deallocated machines accrue
zero compute cost in this model.
• Disk cost equals provisioned GB × monthly rate per GB × provisioned days / calendar days in month.
Detached disks still cost money.
• Month-end estimate equals month-to-date cost × days in month / completed days. Before one full day, show
“Pending”. Use the same daily pace for the next 30-day what-if baseline.
• Flag a running machine when each of the last seven complete days has 24 running hours, mean CPU below
5% and total network traffic below 100 MB. Exactly 5% or 100 MB fails the rule. Recommend verifying
ownership, scheduled jobs and standby requirements before stopping. Savings equal 720 hours of compute
only.
• Flag a disk after seven consecutive complete days continuously unattached and still detached. Recommend
checking backups, ownership and retention before removal. Savings equal one month of disk cost. Never add
two savings estimates for the same resource.
• For each budget, show the highest applicable status in this order. At 100% spent or more show Exceeded,
otherwise above-limit projection shows Forecast over, otherwise at 80% spent or more show Warning,
otherwise On track. Resolve a prior alert when its condition clears or changes. Suppress new evaluations on
incomplete totals.

Reference scenario
All machines run 24 hours daily and all disks exist throughout April. Rates below are invented for testing. All
network values are daily totals. Repeat the listed evidence daily unless specified.
Resource

Team

Evidence

Rate in USD

First 15 days

April projection

AWS web

Core

42% CPU, 800 MB

0.10/hour

$36

$72

AWS dev

Labs

2% CPU, 20 MB

0.05/hour

$18

$36

AWS data

Core

100 GB attached

0.10/GB-month

$5

$10

Azure API

Core

30% CPU, 500 MB

0.15/hour

$54

$108

Azure worker

Labs

3% CPU, 400 MB

0.05/hour

$18

$36

Azure archive

Labs

50 GB detached

0.06/GB-month

$1.50

$3

$132.50

$265

Total

AWS projects $118 and Azure $147. A $250 global budget produces a forecast alert for $15 over budget. AWS
dev alone could save $36 per full month, bringing the estimate to $229. Reviewing Azure archive adds $3 of
potential savings, bringing it to $226, or $24 under budget. Azure worker stays unflagged because its network
usage is high. The preview leaves incurred charges and current alerts unchanged.

Release criteria
A fresh local setup can seed, scan, inspect findings, edit a budget and reset without any cloud account. All five
feature tests and the reliability test above pass. The baseline reconciles to the cent, the runtime works with
internet access blocked after installation, and two resets reproduce the same report. See the implementation
plan.
Product requirements

/

Simulated AWS and Azure

2 / 2
