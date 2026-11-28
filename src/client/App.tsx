import { useEffect, useState, type FormEvent } from "react";
import {
  ShieldCheck,
  ShieldAlert,
  Inbox,
  LayoutDashboard,
  Files,
  CalendarDays,
  History as Clock,
  Plug,
  Settings,
  Building2,
  Menu,
  Plus,
  ArrowRight,
  LockKeyhole,
  ChevronRight,
  PanelLeft,
} from "lucide-react";
import { Contracts, Detail, Editor } from "./Contracts";
import { GettingStarted, ReviewInbox, RiskCenter } from "./Queues";
import { Calendar, Overview, Recent } from "./Reports";
import { api, History, Load, type Contract } from "./workspace";

const nav = [
  ["overview", "Overview", LayoutDashboard],
  ["contracts", "Contracts", Files],
  ["risks", "Renewal risk center", ShieldAlert],
  ["inbox", "Review inbox", Inbox],
  ["calendar", "Renewal calendar", CalendarDays],
  ["activity", "Activity history", Clock],
  ["claude", "Connect Claude", Plug],
  ["settings", "Settings", Settings],
] as const;
function Brand() {
  return (
    <div className="brand">
      <ShieldCheck />
      RenewGuard
    </div>
  );
}
function Login({ done }: { done: () => void }) {
  const [error, set] = useState(""),
    [busy, b] = useState(false);
  async function login(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    b(true);
    try {
      const r = await api<{ data: { csrfToken: string } }>(
        "demo/session",
        "POST",
        { accessCode: new FormData(e.currentTarget).get("code") },
      );
      sessionStorage.setItem("rg.csrf", r.data.csrfToken);
      done();
    } catch (e) {
      set((e as Error).message);
    } finally {
      b(false);
    }
  }
  return (
    <main className="login">
      <section className="identity">
        <Brand />
        <div>
          <div className="ledger" aria-hidden="true">
            <CalendarDays size={82} strokeWidth={1} />
            <span>
              <ShieldCheck size={32} />
            </span>
          </div>
          <p>CONTRACT & RENEWAL MANAGEMENT</p>
          <h1>
            Every contract.
            <br />
            Every deadline.
            <br />
            <em>Zero surprises.</em>
          </h1>
        </div>
        <small>RenewGuard · Financial operations</small>
      </section>
      <section className="entry">
        <form onSubmit={login}>
          <div className="tile">
            <LockKeyhole />
          </div>
          <small>EVALUATION WORKSPACE</small>
          <h1>Workspace sign-in</h1>
          <p>
            Enter your evaluation access code to manage contracts and renewal
            deadlines.
          </p>
          <label>
            Access code
            <input
              autoComplete="current-password"
              type="password"
              name="code"
              required
              placeholder="Enter access code"
            />
          </label>
          {error && <p role="alert">{error}</p>}
          <button className="primary" disabled={busy}>
            {busy ? "Signing in…" : "Open workspace"} <ArrowRight size={16} />
          </button>
          <small>Restricted access · Synthetic evaluation data</small>
        </form>
      </section>
    </main>
  );
}
function CopyPrompt({ children }: { children: string }) {
  const [status, setStatus] = useState("");
  return <><blockquote>{children}</blockquote>
    <button onClick={async () => {
      try { await navigator.clipboard.writeText(children); setStatus("Copied to clipboard."); }
      catch { setStatus("Select the prompt text and copy it manually."); }
    }}>Copy prompt</button> <span role="status">{status}</span></>;
}
function Claude() {
  return (
    <>
      <section className="panel">
        <h2>Connect your Claude workspace</h2>
        <p>
          Claude extracts terms from a synthetic contract. RenewGuard stores the
          record and calculates its deadlines. A human confirms the terms.
        </p>
        <ol>
          <li>
            In Claude, open Customize → Connectors and add a custom web
            connector.
          </li>
          <li>
            Choose Streamable HTTP and enter the public HTTPS endpoint below.
            {location.protocol === "https:" ? (
              <pre>{location.origin}/mcp</pre>
            ) : (
              <p>For this local preview, use the deployed Worker’s HTTPS address followed by <code>/mcp</code>.</p>
            )}
          </li>
          <li>
            Select No sign-in and add the required <code>x-api-key</code>{" "}
            request header using your evaluator connector key. This requires a
            Claude workspace with request-header support.
          </li>
          <li>Enable the connector in your conversation.</li>
        </ol>
        <h3>Try a synthetic import</h3>
        <CopyPrompt>
          Import Example Studio’s USD 125 monthly support contract, renewing
          March 1, 2028 with 30 days’ notice. Use key example-studio-01 and
          leave unspecified terms unknown.
        </CopyPrompt>
        <h3>Check the stored commitments</h3>
        <CopyPrompt>
          Find pending contracts for Example Studio, show their next cancellation
          deadlines, and summarize the workspace’s annual commitments by currency.
        </CopyPrompt>
        <h3>Available capabilities</h3>
        <p>
          Create pending contracts, list and retrieve records, find upcoming
          deadlines, summarize commitments by currency, and check storage
          readiness.
        </p>
      </section>
      <Recent imports />
    </>
  );
}
export function App() {
  const [logged, l] = useState(!!sessionStorage.getItem("rg.csrf")),
    [route, r] = useState(location.hash.slice(1) || "overview"),
    [open, o] = useState(false),
    [message, m] = useState(""),
    [revision, v] = useState(0);
  useEffect(() => {
    const change = () => {
      r(location.hash.slice(1) || "overview");
      o(false);
    };
    const expire = () => {
      sessionStorage.removeItem("rg.csrf");
      l(false);
    };
    window.addEventListener("hashchange", change);
    window.addEventListener("rg-expired", expire);
    return () => {
      window.removeEventListener("hashchange", change);
      window.removeEventListener("rg-expired", expire);
    };
  }, []);
  useEffect(() => {
    if (message) {
      const t = setTimeout(() => m(""), 6000);
      return () => clearTimeout(t);
    }
  }, [message]);
  if (!logged) return <Login done={() => l(true)} />;
  const [section, id] = route.split("/"),
    group = ["edit", "new", "archive"].includes(section!)
      ? "contracts"
      : section;
  const title =
    section === "new"
      ? "New contract"
      : section === "edit"
        ? "Edit contract"
        : id
          ? "Contract details"
          : (nav.find((n) => n[0] === section)?.[1] ?? "Page not found");
  const refresh = () => v((x) => x + 1);
  return (
    <div className="desk">
      <aside className={open ? "opened" : ""}>
        <Brand />
        <small>WORKSPACE</small>
        <nav>
          {nav.map(([k, label, I]) => (
            <a
              key={k}
              href={"#" + k}
              aria-current={group === k ? "page" : undefined}
              onClick={() => o(false)}
            >
              <I size={18} />
              {label}
            </a>
          ))}
        </nav>
        <div className="sidefoot">
          <Building2 size={20} />
          <div>
            Evaluation workspace<small>Synthetic data</small>
          </div>
        </div>
      </aside>
      <div className="body">
        <header>
          <button
            className="mobile"
            aria-label="Toggle navigation"
            aria-expanded={open}
            onClick={() => o(!open)}
          >
            <Menu />
          </button>
          <PanelLeft size={17} />
          <span>Workspace</span>
          <ChevronRight size={14} />
          <b>{title}</b>
          <div className="profile">EV</div>
        </header>
        <main key={route + revision}>
          <div className="pagehead">
            <div>
              <small>FINANCE WORKSPACE</small>
              <h1>{section === "overview" ? "Financial overview" : title}</h1>
            </div>
            {(group === "overview" || (section === "contracts" && !id)) && (
              <a className="primary" href="#new">
                <Plus size={17} />
                New contract
              </a>
            )}
          </div>
          {section === "overview" ? (
            <Overview />
          ) : section === "new" ? (
            <Editor notify={m} />
          ) : id && ["contracts", "archive", "edit"].includes(section!) ? (
            <Load<{ data: Contract }> path={"contracts/" + id}>
              {({ data }) =>
                section === "edit" ? (
                  <Editor c={data} notify={m} />
                ) : (
                  <Detail
                    c={data}
                    notify={m}
                    archive={section === "archive"}
                    refresh={refresh}
                  />
                )
              }
            </Load>
          ) : section === "contracts" ? (
            <Contracts />
          ) : section === "calendar" ? (
            <Calendar />
          ) : section === "risks" ? (
            <RiskCenter />
          ) : section === "inbox" ? (
            <ReviewInbox />
          ) : section === "activity" ? (
            <History />
          ) : section === "claude" ? (
            <Claude />
          ) : section === "settings" ? (
            <><GettingStarted />
            <section className="panel">
              <h2>Evaluation workspace</h2>
              <p>Shared evaluator access · Synthetic records only</p>
              <p>
                Calendar dates use UTC. Financial commitments retain each
                contract’s currency.
              </p>
              <button
                onClick={async () => {
                  try {
                    await api("demo/logout", "POST");
                    sessionStorage.removeItem("rg.csrf");
                    l(false);
                  } catch (e) {
                    m((e as Error).message);
                  }
                }}
              >
                Sign out
              </button>
            </section></>
          ) : (
            <a href="#overview">Return to overview</a>
          )}
        </main>
      </div>
      {message && (
        <div className="toast" role="status">
          {message}
          <button aria-label="Dismiss notification" onClick={() => m("")}>
            ×
          </button>
        </div>
      )}
    </div>
  );
}
