import { useState } from "react";
import { GettingStarted } from "./Queues";
import { Wallet, CalendarDays, Files, ClipboardCheck } from "lucide-react";
import {
  Load,
  Badge,
  Link,
  Pager,
  day,
  today,
  money,
  type Page,
  type Contract,
} from "./workspace";
type Dashboard = {
  activeContracts: number;
  pendingReview: number;
  unpricedCommitments: number;
  unpricedUpcoming: number;
  byCurrency: {
    currency: string;
    annualizedMinor: string;
    upcomingExposureMinor: string;
  }[];
  byCategory: {
    category: string | null;
    currency: string;
    annualizedMinor: string;
  }[];
  categoryPage: { hasMore: boolean };
};
type Deadline = {
  contractId: string;
  title: string;
  vendorName: string;
  type: string;
  date: string;
  urgency: string;
};
function Rows({ rows }: { rows: Deadline[] }) {
  return (
    <>
      {rows.map((e) => (
        <article key={e.contractId + e.type}>
          <div className="datebox">
            {e.date.slice(8)}
            <small>
              {new Date(e.date + "T00:00Z").toLocaleString("en", {
                month: "short",
                timeZone: "UTC",
              })}
            </small>
          </div>
          <div className="grow">
            <Link c={{ id: e.contractId, title: e.title }} />
            <small>
              {e.vendorName} ·{" "}
              {e.type === "renewal" ? "Renewal" : "Cancellation deadline"}
            </small>
          </div>
          <Badge value={e.urgency} />
        </article>
      ))}
      {!rows.length && <p>No deadlines in this period.</p>}
    </>
  );
}
export function Recent({ imports = false }: { imports?: boolean }) {
  return (
    <section className="panel">
      <h2>{imports ? "Recent MCP imports" : "Recently updated contracts"}</h2>
      <Load<Page<Contract>>
        path={
          "contracts?limit=5" + (imports ? "&source=mcp&sort=createdAt" : "")
        }
      >
        {(r) => (
          <>
            {r.data.map((c) => (
              <article key={c.id}>
                <div className="avatar">
                  {c.vendorName.slice(0, 2).toUpperCase()}
                </div>
                <div className="grow">
                  <Link c={c} />
                  <small>{c.vendorName}</small>
                </div>
                <Badge value={c.reviewStatus} />
              </article>
            ))}
            {!r.data.length && (
              <p>
                {imports
                  ? "No active MCP imports recorded."
                  : "No active contracts yet."}
              </p>
            )}
          </>
        )}
      </Load>
    </section>
  );
}
export function Overview() {
  const [offset, set] = useState(0);
  return (
    <>
      <Load<{ data: Dashboard }> path={"dashboard?limit=10&offset=" + offset}>
        {({ data: d }) => (
          <>
            {d.activeContracts === 0 ? <GettingStarted /> :
              <details><summary>Getting started</summary><GettingStarted /></details>}
            <div className="metrics">
              {[
                {
                  label: "Annual commitment",
                  icon: Wallet,
                  value: d.byCurrency.map((x) =>
                    money(x.annualizedMinor, x.currency),
                  ),
                  hint: "Annualized by currency",
                },
                {
                  label: "Renewal exposure",
                  icon: CalendarDays,
                  value: d.byCurrency.map((x) =>
                    money(x.upcomingExposureMinor, x.currency),
                  ),
                  hint: "Estimated · next 30 days",
                },
                {
                  label: "Active contracts",
                  icon: Files,
                  value: [d.activeContracts],
                  hint: "Excludes archived records",
                },
                {
                  label: "Pending reviews",
                  icon: ClipboardCheck,
                  value: [d.pendingReview],
                  hint: "Awaiting human review",
                },
              ].map((m) => (
                <div className="metric" key={m.label}>
                  <m.icon size={20} />
                  <h3>{m.label}</h3>
                  <strong>
                    {m.value.length
                      ? m.value.map((v) => <span key={v}>{v}</span>)
                      : "—"}
                  </strong>
                  <small>{m.hint}</small>
                </div>
              ))}
            </div>
            <p>Exposure estimates one recorded billing-period charge per priced renewal. {d.unpricedUpcoming} upcoming renewals lack pricing. Totals include terms awaiting human review.</p>
            <div className="split">
              <section className="panel">
                <h2>Spend by category</h2>
                <small>
                  Annualized commitments · {d.unpricedCommitments} unpriced
                </small>
                {d.byCategory.map((x) => {
                  const total = d.byCurrency.find(
                    (t) => t.currency === x.currency,
                  )!;
                  const pct =
                    Number(
                      (BigInt(x.annualizedMinor) * 10000n) /
                        (BigInt(total.annualizedMinor) || 1n),
                    ) / 100;
                  return (
                    <div
                      className="bar"
                      key={JSON.stringify([x.category, x.currency])}
                    >
                      <div>
                        {x.category ?? "Uncategorized"}
                        <b>{money(x.annualizedMinor, x.currency)}</b>
                      </div>
                      <progress
                        aria-label={
                          (x.category ?? "Uncategorized") +
                          " share of " +
                          x.currency
                        }
                        value={pct}
                        max={100}
                      />
                    </div>
                  );
                })}
                {!d.byCategory.length && (
                  <p>Priced contracts will appear here.</p>
                )}
                {(offset > 0 || d.categoryPage.hasMore) && (
                  <footer>
                    <button disabled={!offset} onClick={() => set(offset - 10)}>
                      Previous
                    </button>
                    <button
                      disabled={!d.categoryPage.hasMore}
                      onClick={() => set(offset + 10)}
                    >
                      Next
                    </button>
                  </footer>
                )}
              </section>
              <section className="panel">
                <h2>Urgent cancellations</h2>
                <small>Overdue or due within seven days</small>
                <Load<Page<Deadline>>
                  path={"deadlines?type=cancellation&to=" + day(7) + "&limit=5"}
                >
                  {(r) => (
                    <>
                      <Rows rows={r.data} />
                      <a href="#calendar">Open renewal calendar →</a>
                    </>
                  )}
                </Load>
              </section>
            </div>
          </>
        )}
      </Load>
      <div className="split">
        <Recent />
        <Recent imports />
      </div>
    </>
  );
}
export function Calendar() {
  const [month, set] = useState(today().slice(0, 7)),
    [upcoming, setUpcoming] = useState(false),
    [offset, p] = useState(0);
  const start = new Date(month + "-01T00:00Z");
  function boundary(delta: number, date: number) {
    return new Date(
      Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + delta, date),
    )
      .toISOString()
      .slice(0, 10);
  }
  function move(n: number) {
    setUpcoming(false);
    set(boundary(n, 1).slice(0, 7));
    p(0);
  }
  return (
    <section className="panel">
      <a href="/api/exports/deadlines" download>Export active deadlines (CSV)</a>
      <div className="heading">
        <h2>
          {upcoming ? "Next 30 days" : start.toLocaleString("en", {
            month: "long",
            year: "numeric",
            timeZone: "UTC",
          })}
        </h2>
        <div>
          <button aria-pressed={upcoming} onClick={() => {
            setUpcoming(true);
            p(0);
          }}>Upcoming events</button>{" "}
          <button aria-label="Previous month" onClick={() => move(-1)}>
            ←
          </button>{" "}
          <button
            onClick={() => {
              setUpcoming(false);
              set(today().slice(0, 7));
              p(0);
            }}
          >
            Today
          </button>{" "}
          <button aria-label="Next month" onClick={() => move(1)}>
            →
          </button>
        </div>
      </div>
      <Load<Page<Deadline>>
        path={
          "deadlines?from=" +
          (upcoming ? today() : month + "-01") +
          "&to=" +
          (upcoming ? day(30) : boundary(1, 0)) +
          "&limit=10&offset=" +
          offset
        }
      >
        {(r) => (
          <>
            <Rows rows={r.data} />
            <Pager offset={offset} total={r.page.total} change={p} />
          </>
        )}
      </Load>
    </section>
  );
}
