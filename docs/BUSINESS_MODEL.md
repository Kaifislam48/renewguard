# RenewGuard | Business model

**The buying question:** Would a finance lead pay ₹499 each month to know which vendor decision is due next, who owns it, and which contract terms a human has checked? RenewGuard has a working evaluation product. Demand, prices, conversion and retention below are hypotheses to test.

## Customer and job

Start with founder-led Indian startups and service SMBs with roughly 10–100 employees, 15–75 recurring vendor agreements and one person maintaining the spend register. These ranges guide prospect selection. A useful buying trigger is an upcoming budget review, a finance handover or a renewal whose notice date took effort to find. A team with three stable subscriptions may already be well served by a calendar.

The economic buyer is the founder or finance head who owns recurring spend. The likely champion is the finance or operations manager who reconciles agreements. Department owners supply context on whether a tool is still needed. In discovery, identify who can authorize a purchase and who would actually update the terms next month.

The operator has three jobs. At intake, capture what the agreement really says and flag omissions. Before the notice date, bring the right owner a decision while cancellation is still possible. At budget review, explain upcoming exposure by currency and trace a disputed figure back to the reviewed terms. A renewal charge or exposure estimate alone cannot establish realized savings.

## Alternatives and reason to buy

| Existing approach | When it works | Reason to try RenewGuard |
|---|---|---|
| Spreadsheet plus calendar | One careful owner, few vendors | Change the renewal date once and see its notice deadline recalculate. The edit and review remain in the contract history. |
| Shared inbox or chat | Finding the original agreement and discussing it | A finance teammate can open the current record, identify missing terms and confirm review after the conversation closes. |
| Accounting or card statement | Reconciling a charge that has posted | A contract can reveal a decision date before the next charge appears. Finance still uses its ledger for actuals. |
| Procurement or contract lifecycle suite | Teams also need sourcing, legal approvals and formal purchasing | Test whether small teams prefer a narrower register they can evaluate with one agreement. Implementation effort and willingness to switch need buyer evidence. |

**Bring your own AI.** A customer uses an eligible Claude workspace to read or describe a contract. Its connector sends structured terms to RenewGuard. RenewGuard runs no inference service and needs no AI API key. The customer is responsible for their Claude access. Manual entry works independently. Claude can explain a clause, but a conversation by itself does not maintain this team's shared D1 register, enforce human review or recompute a calendar after a teammate edits the record. That continuing workflow is the proposed unit of value.

## Product and packaging

**Implemented today:** a restricted synthetic evaluation workspace, manual creation, MCP import and reads, a human review inbox, versioned edits, activity history, a risk queue, calendar, currency-separated financial estimates and CSV exports. Monitoring runs when the workspace is opened. A confirmed import from the founder's own Claude account is still a submission requirement. [Evaluator guide](EVALUATOR_GUIDE.md) · [QA evidence](QA_REPORT.md)

**Proposed monthly workspace prices.** Starter at **₹499** would serve one operator with up to 25 active agreements using the register, review, calendar and exports. Business at **₹1,499** would test demand for up to 100 agreements, named teammates, assigned reviews and scheduled in-app alerts. Both prices, limits and entitlements are experiments. The evaluation app has no billing, tier enforcement, named-user accounts or scheduled delivery. Customer isolation and individual access must precede any pilot with confidential records.

## Costs and unit economics

Cloudflare publishes a Workers Free allowance of 100,000 requests per day with a 10 ms CPU limit per invocation. D1 Free includes 5 million rows read and 100,000 rows written per day and 5 GB total storage. A D1 query can scan many rows for one result. The relevant units are rows and CPU as well as requests. Pricing checked November 28, 2026. [Workers pricing](https://developers.cloudflare.com/workers/platform/pricing/) · [D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

**Illustrative month, not measured usage.** Assume a future shared deployment with isolated workspaces, 100 active customers and, per customer per day, 40 dynamic requests, 3,000 rows read and 60 rows written including history and indexes. Assume 1 MB stored per customer. That gives 4,000 requests, 300,000 reads and 6,000 writes per day, and about 100 MB stored overall. Conditional on these assumptions, daily peaks, CPU and all other quotas fitting the free tier, estimated incremental Workers + D1 invoice cost is **₹0 per customer per month**. Model API spend by RenewGuard is also ₹0. This is neither a load test nor a guarantee of future capacity.

Founder time is the more important early cost. At an assumed ₹600/hour, 15 minutes of monthly support costs ₹150 per customer. A 45-minute setup adds ₹450 once. Under those assumptions Starter has ₹349/month left after ongoing support and hosting, before acquisition, engineering, taxes or other overhead. In month one it would be ₹101 underwater including setup. At Business pricing the same ongoing assumptions leave ₹1,349/month. Log onboarding minutes, D1 row counts, peak daily traffic and support time during pilots. If Starter consistently needs assisted setup, simplify onboarding or change the offer before scaling. No paid infrastructure is required by this plan.

## Founder-led validation and the first 100 customers

1. **Discovery before selling.** Invite 15 finance leads to walk through their last renewal using a redacted example. Ask when the team learned of the notice period, who owned the decision and which tool they opened. Record evidence of recurring effort and reasons the current system works. Ask permission before retaining any buyer detail.
2. **First 10 paying workspaces, direct.** Approach 50 qualified founders through warm introductions and targeted outreach. Offer a 20-minute assisted walkthrough with synthetic terms. Show the proposed price, ask who controls the budget, then invite a time-bounded pilot with an explicit purchase decision. Count a customer only after payment. A meeting, compliment or letter of intent is a different outcome.
3. **Next 30, through finance partners.** Recruit six fractional CFO or bookkeeping practices. Test a referral workflow around their clients' next notice dates. The planning target is five distinct paying clients per practice. Start with one partner and verify a second client converts before expanding.
4. **Final 60, through repeatable channels.** Target 30 from operator-community clinics on reading cancellation clauses and 30 from referrals by activated customers. Ask for an introduction only after the referring operator has reviewed a real deadline. Attribute each paid workspace to one channel and deduplicate it. The 10 + 30 + 60 plan is a target, with no claimed existing pipeline.

Keep a discovery log of the current workaround, buyer, next notice date, proposed tier, concrete commitment and rejection reason. Offer the same package and price to comparable prospects in a cohort. After ten qualified offers, look for at least three willing to authorize a paid pilot and two that still use the workflow through a later renewal decision. These are proposed decision thresholds. If buyers want the calendar but decline to pay, test whether the objection is trust, onboarding effort, price or a genuinely sufficient spreadsheet. Review cost per paid workspace and time to first review before committing to paid acquisition.

## Metrics for a commercial pilot

- **Activation:** Share of new workspaces that add a contract with a known renewal date, confirm human review and open its deadline within seven days. Track median time to first reviewed deadline and distinguish manual entry from MCP intake.
- **Retention:** For activated cohorts, measure the proportion recording another review or material edit during days 31–60. Separately measure how many workspaces with a notice date that month return before the deadline. A workspace with no deadline due belongs in a different denominator.
- **Revenue:** Track collected recurring revenue, paying workspaces, paid conversion from qualified trials and monthly recurring revenue lost to cancellation. Compute acquisition payback as acquisition cost per paying workspace divided by monthly contribution after servicing. Instrument consented workspace-level events and billing records before reporting these metrics. Demo imports and browser tests are excluded.

## Roadmap and vision

**Year one, proposed.** In Q1, test buyer pain and pricing with redacted workflows. In Q2, build isolated customer workspaces, identity, credential rotation and a restore procedure before onboarding confidential contracts. In Q3, trial named reviewers and deduplicated deadline alerts with willing teams and measure whether they return before a notice date. In Q4, expand the strongest acquisition channel only if paid retention and support economics hold. The first 100 paying workspaces are a goal, not a forecast.

**Three-year vision.** Give finance teams a reliable record of what they committed to, when they can act and what decision they made. With customer permission, link contract decisions to accounting evidence so finance can distinguish forecast exposure from actual expenditure. Expand to multi-entity approvals and partner-managed workspaces only after repeated customer demand. The founder's combination of engineering and business development makes it practical to run discovery and ship the smallest useful workflow in the same cycle.
