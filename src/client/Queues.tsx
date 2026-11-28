import { useState } from "react";
import { Badge, Link, Load, Pager, type Contract, type Page } from "./workspace";

export function ReviewInbox() {
  const [offset, setOffset] = useState(0);
  return <section className="panel">
    <h2>Imports awaiting verification</h2>
    <p>Open the contract, compare its terms with the original agreement, then edit or confirm review.</p>
    <Load<Page<Contract>> path={"contracts?source=mcp&reviewStatus=pending&sort=createdAt&direction=asc&limit=10&offset=" + offset}>
      {r => <>
        {r.data.map(c => <article key={c.id}>
          <div className="grow"><Link c={c}/><small>{c.vendorName} · Imported via MCP · <time dateTime={c.createdAt}>{new Date(c.createdAt).toLocaleString()}</time></small></div>
          <a href={"#edit/" + c.id}>Edit terms</a>
        </article>)}
        {!r.data.length && <p>No pending imports on this page.</p>}
        <Pager offset={offset} total={r.page.total} change={setOffset}/>
      </>}
    </Load>
  </section>;
}

type Risk = Pick<Contract, "id" | "title" | "vendorName" | "reviewStatus"> & { date: string | null; type: string; priority: string };
export function RiskCenter() {
  const [group, setGroup] = useState("automatic");
  const [offset, setOffset] = useState(0);
  return <section className="panel">
    <div className="heading"><h2>Renewal attention queue</h2>
      <select aria-label="Renewal group" value={group} onChange={e => { setGroup(e.target.value); setOffset(0); }}>
        <option value="automatic">Automatic renewals</option>
        <option value="ordinary">Non-automatic renewals</option>
        <option value="unconfirmed">Unconfirmed renewal terms</option>
      </select>
    </div>
    <p>Overdue dates appear first. Critical dates fall within 7 days, upcoming dates within 8–30 days. A renewal reminder appears when the cancellation deadline is unknown.</p>
    <Load<Page<Risk> & { asOf: string }> path={"risks?group=" + group + "&limit=10&offset=" + offset}>
      {r => <>
        <small>As of {r.asOf} UTC</small>
        {r.data.map(c => <article key={c.id}>
          <div className="grow"><Link c={c}/><small>{c.vendorName} · {c.date ? c.type + " · " + c.date : "Date unconfirmed"} · {c.reviewStatus}</small></div>
          <Badge value={c.priority}/>
        </article>)}
        {!r.data.length && <p>No contracts in this queue.</p>}
        <Pager offset={offset} total={r.page.total} change={setOffset}/>
      </>}
    </Load>
  </section>;
}

export function GettingStarted() {
  return <section className="panel"><h2>Set up your first contract</h2>
    <ol>
      <li><a href="#claude">Connect Claude</a> and import the terms of a synthetic agreement.</li>
      <li>To enter terms yourself, <a href="#new">create a contract manually</a>.</li>
      <li>Open the <a href="#inbox">review inbox</a>, verify the imported terms and confirm review.</li>
    </ol>
  </section>;
}
