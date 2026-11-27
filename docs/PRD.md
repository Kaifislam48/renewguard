# Product requirements

A missed notice deadline can commit a company to another term before the renewal date arrives. RenewGuard gives finance and operations teams one place to see what renews, what it costs and when a decision is due.

## Primary journey

A finance manager uploads or describes a contract in Claude. Claude extracts the vendor, commercial terms and any uncertain fields, then calls a workspace-scoped MCP tool. An operations reviewer opens the resulting record in RenewGuard, checks the terms and corrects the values. The finance manager uses the upcoming deadlines and spend view without reopening the chat.

## Launch acceptance criteria

1. **Contract management and MCP.** A tool call returns a persistent D1 record ID. Retrying the same request creates one contract. The record survives closing Claude and reloading RenewGuard.
2. **Human review.** Imports start in review. A reviewer can correct the commercial terms, record unresolved terms and explicitly confirm the record. Missing information stays visible.
3. **Financial overview.** Display recurring commitments grouped by currency and cadence or normalized to annual amounts where cadence is known. Display unpriced records separately. Totals reconcile to underlying contracts.
4. **Calendar.** Display cancellation notice deadlines and renewal dates as distinct events. A record can have two events on the same date. Selecting an event opens its contract.
5. **History.** Preserve actor, source, timestamp and changed fields for each creation, edit and review decision.
6. **Evaluation.** Provide a public HTTPS entry point and restricted access to the evaluator's workspace. One workspace cannot retrieve another workspace's records by guessing an ID.
7. **Independence.** Review, edits, financial summaries and calendar use stored data. All model inference happens in Claude.

## Foundation acceptance

The shell can distinguish a migrated database from a failed connection. The REST endpoint and MCP readiness tool report the same storage condition. The repository builds for Workers, has an executable migration and documents how to complete the launch journey. There are no sample contracts or simulated spend totals.

## Release evidence

Use a synthetic contract with a known renewal date, notice period and price. Capture the MCP-created ID, the independently edited record after reload, its updated deadline, its activity entry and the public URL. A record without a known notice period must not generate a guessed deadline.
