import { useState, type FormEvent } from "react";
import {
  currencySchema,
  cycleSchema,
  termKeys,
  createSchema,
  type Terms,
} from "../shared/contracts";
import {
  Badge,
  Load,
  Link,
  Pager,
  History,
  api,
  money,
  type Contract,
  type Page,
} from "./workspace";
const labels: Record<keyof Terms, string> = {
  vendorName: "Vendor name",
  title: "Contract title",
  amountMinor: "Amount in minor units",
  currency: "Currency",
  billingCycle: "Billing cycle",
  nextRenewalDate: "Next renewal date",
  noticeDays: "Cancellation notice (days)",
  explicitCancellationDate: "Contractual cancellation date",
  autoRenew: "Automatic renewal",
  owner: "Contract owner",
  category: "Vendor category",
  description: "Description",
  notes: "Notes",
};
export function Contracts() {
  const [search, s] = useState(""),
    [status, f] = useState(""),
    [sort, o] = useState("updatedAt"),
    [direction, d] = useState("desc"),
    [offset, p] = useState(0);
  const query = new URLSearchParams({
    limit: "10",
    offset: String(offset),
    sort,
    direction,
    ...(search.trim() ? { search: search.trim() } : {}),
    ...(status ? { reviewStatus: status } : {}),
  });
  return (
    <section className="panel">
      <a href="/api/exports/contracts" download>Export all contracts (CSV)</a>
      <div className="filters">
        <input
          aria-label="Search contracts"
          placeholder="Search vendor or title"
          value={search}
          onChange={(e) => {
            s(e.target.value);
            p(0);
          }}
        />
        <select
          aria-label="Review status"
          value={status}
          onChange={(e) => {
            f(e.target.value);
            p(0);
          }}
        >
          {["", "pending", "reviewed", "archived"].map((x) => (
            <option key={x} value={x}>
              {x || "Active contracts"}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort contracts"
          value={sort}
          onChange={(e) => {
            o(e.target.value);
            p(0);
          }}
        >
          {Object.entries({
            updatedAt: "Last updated",
            vendorName: "Vendor",
            nextRenewalDate: "Renewal",
            cancellationDeadline: "Deadline",
          }).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <button
          onClick={() => {
            d(direction === "asc" ? "desc" : "asc");
            p(0);
          }}
        >
          {direction === "asc" ? "Ascending" : "Descending"}
        </button>
      </div>
      <Load<Page<Contract>> path={"contracts?" + query}>
        {(r) => (
          <>
            <div className="scroll">
              <table>
                <thead>
                  <tr>
                    {[
                      "Vendor / contract",
                      "Amount / cycle",
                      "Renewal",
                      "Cancel by",
                      "Owner",
                      "Source",
                      "Review",
                      "Risk",
                      "Actions",
                    ].map((t) => (
                      <th key={t}>{t}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {r.data.map((c) => (
                    <tr key={c.id}>
                      <td>
                        <strong>{c.vendorName}</strong>
                        <Link c={c} />
                      </td>
                      <td>
                        {money(c.amountMinor, c.currency)}
                        <small>{c.billingCycle ?? "Unknown cycle"}</small>
                      </td>
                      <td>{c.nextRenewalDate ?? "—"}</td>
                      <td>{c.cancellationDeadline ?? "—"}</td>
                      <td>{c.owner ?? "Unassigned"}</td>
                      <td>{c.source.toUpperCase()}</td>
                      <td>
                        <Badge value={c.reviewStatus} />
                      </td>
                      <td>
                        <Badge value={c.cancellationUrgency} />
                      </td>
                      <td>
                        {c.reviewStatus !== "archived" && (
                          <>
                            <a href={"#edit/" + c.id}>Edit</a> ·{" "}
                            <a href={"#archive/" + c.id}>Archive</a>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!r.data.length && <p>No contracts match this view.</p>}
            <Pager offset={offset} total={r.page.total} change={p} />
          </>
        )}
      </Load>
    </section>
  );
}
type Props = { notify: (s: string) => void; refresh: () => void };
export function Detail({
  c,
  archive,
  notify,
  refresh,
}: { c: Contract; archive: boolean } & Props) {
  const [busy, set] = useState(false);
  async function action(kind: string) {
    if (
      !window.confirm(
        kind === "archive"
          ? "Archive this contract and remove it from active reporting?"
          : "Confirm you reviewed these contract terms?",
      )
    )
      return;
    set(true);
    try {
      await api("contracts/" + c.id + "/" + kind, "POST", {
        version: c.version,
      });
      location.hash = "contracts/" + c.id;
      notify("Contract " + (kind === "review" ? "reviewed" : "archived"));
      refresh();
    } catch (e) {
      notify((e as Error).message);
      refresh();
    } finally {
      set(false);
    }
  }
  return (
    <>
      <section className="panel">
        <div className="heading">
          <div>
            <small>{c.vendorName}</small>
            <h2>{c.title}</h2>
          </div>
          <Badge value={c.reviewStatus} />
        </div>
        <div className="facts">
          {Object.entries({
            ...Object.fromEntries(termKeys.map((k) => [labels[k], c[k]])),
            "Annualized commitment": money(c.annualizedMinor, c.currency),
            "Cancellation deadline": c.cancellationDeadline,
            "Days until cancellation": c.daysUntilCancellation,
            "Record source": c.source,
          }).map(([k, v]) => (
            <div key={k}>
              <small>{k}</small>
              <strong>{v === null ? "Unknown" : String(v)}</strong>
            </div>
          ))}
        </div>
        {c.reviewStatus !== "archived" && (
          <div className="filters">
            <a className="btn" href={"#edit/" + c.id}>
              Edit contract
            </a>
            {c.reviewStatus === "pending" && (
              <button disabled={busy} onClick={() => action("review")}>
                Confirm review
              </button>
            )}
            <button
              className={archive ? "danger" : ""}
              disabled={busy}
              onClick={() => action("archive")}
            >
              Archive contract
            </button>
          </div>
        )}
      </section>
      <History id={c.id} />
    </>
  );
}
export function Editor({
  c,
  notify,
}: {
  c?: Contract;
  notify: (s: string) => void;
}) {
  const [base, setBase] = useState(c),
    [fields, setFields] = useState<Record<string, string>>(() =>
      Object.fromEntries(termKeys.map((k) => [k, String(c?.[k] ?? "")])),
    ),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [key] = useState(() => crypto.randomUUID());
  async function save(e: FormEvent) {
    e.preventDefault();
    setError("");
    const input = Object.fromEntries(
      termKeys.map((k) => {
        const v = fields[k];
        return [
          k,
          !v
            ? null
            : k === "amountMinor" || k === "noticeDays"
              ? Number(v)
              : k === "autoRenew"
                ? v === "true"
                : v,
        ];
      }),
    );
    const parsed = createSchema.safeParse(input);
    if (!parsed.success) {
      setError(
        parsed.error.issues
          .map((i) => labels[i.path[0] as keyof Terms] + ": " + i.message)
          .join(" · "),
      );
      return;
    }
    setBusy(true);
    try {
      const changes = Object.fromEntries(
        termKeys
          .filter((k) => parsed.data[k] !== base?.[k])
          .map((k) => [k, parsed.data[k]]),
      );
      if (base && !Object.keys(changes).length) {
        location.hash = "contracts/" + base.id;
        return;
      }
      const r = await api<{ data: Contract }>(
        base ? "contracts/" + base.id : "contracts",
        base ? "PATCH" : "POST",
        base ? { ...changes, version: base.version } : parsed.data,
        key,
      );
      notify(base ? "Contract updated" : "Contract created");
      location.hash = "contracts/" + r.data.id;
    } catch (e) {
      if ((e as { status: number }).status === 409 && base) {
        try {
          const { data: latest } = await api<{ data: Contract }>(
            "contracts/" + base.id,
          );
          const touched = termKeys.filter((k) => parsed.data[k] !== base[k]);
          setFields((old) =>
            Object.fromEntries(
              termKeys.map((k) => [
                k,
                touched.includes(k) ? old[k]! : String(latest[k] ?? ""),
              ]),
            ),
          );
          setBase(latest);
          setError(
            "Another edit was saved. Your changes are preserved. Review before saving again. " +
              touched
                .filter((k) => base[k] !== latest[k])
                .map(
                  (k) =>
                    labels[k] +
                    " now stored as " +
                    String(latest[k] ?? "unknown"),
                )
                .join(". "),
          );
        } catch (failure) {
          setError((failure as Error).message);
        }
      } else setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="panel" onSubmit={save}>
      <h2>Commercial terms</h2>
      <p>Enter the stated terms. Leave unknown values blank.</p>
      <div className="formgrid">
        {termKeys.map((k) => {
          const choices =
            k === "currency"
              ? currencySchema.options
              : k === "billingCycle"
                ? cycleSchema.options
                : k === "autoRenew"
                  ? ["true", "false"]
                  : null;
          const props = {
            "aria-label": labels[k],
            value: fields[k],
            onChange: (e: { target: { value: string } }) =>
              setFields({ ...fields, [k]: e.target.value }),
          };
          return (
            <label key={k}>
              {labels[k]}
              {choices ? (
                <select {...props}>
                  <option value="">Unknown</option>
                  {choices.map((x) => (
                    <option key={x}>{x}</option>
                  ))}
                </select>
              ) : k === "description" || k === "notes" ? (
                <textarea {...props} />
              ) : (
                <input
                  {...props}
                  required={k === "vendorName" || k === "title"}
                  type={
                    k.endsWith("Date")
                      ? "date"
                      : k === "amountMinor" || k === "noticeDays"
                        ? "number"
                        : "text"
                  }
                  min="0"
                  step="1"
                />
              )}
            </label>
          );
        })}
      </div>
      {error && <p role="alert">{error}</p>}
      <footer>
        <a href={base ? "#contracts/" + base.id : "#contracts"}>Cancel</a>
        <button className="primary" disabled={busy}>
          Save contract
        </button>
      </footer>
    </form>
  );
}
