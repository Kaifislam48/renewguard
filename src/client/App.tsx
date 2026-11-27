import { useEffect, useState } from "react";
import { Activity, ArrowDown, Cable, Check, ChevronDown, Database, FileCheck2, RefreshCw, ShieldCheck } from "lucide-react";
import { readinessSchema, type Readiness } from "../shared/readiness";

async function readStatus(signal?: AbortSignal) {
  const response = await fetch("/api/health", { cache: "no-store", signal: signal ?? null });
  return readinessSchema.parse(await response.json());
}

export function App() {
  const [status, setStatus] = useState<Readiness>();
  const [pending, setPending] = useState(true);
  const [failed, setFailed] = useState(false);

  async function refresh(signal?: AbortSignal) {
    setPending(true);
    try {
      const next = await readStatus(signal);
      if (!signal?.aborted) {
        setStatus(next);
        setFailed(false);
      }
    } catch {
      if (!signal?.aborted) {
        setStatus(undefined);
        setFailed(true);
      }
    } finally {
      if (!signal?.aborted) setPending(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void refresh(controller.signal);
    return () => controller.abort();
  }, []);

  const ready = status?.database === "ready";
  const state = pending ? "Checking" : failed ? "Check failed" : ready ? "Connected" : "Unavailable";
  return (
    <div className="page">
      <header className="mast"><div className="frame mast-inner">
        <a className="brand" href="/" aria-label="RenewGuard home"><ShieldCheck aria-hidden="true" />RenewGuard</a>
        <span className="mast-divider" /><span className="workspace-label">Workspace</span>
        <a className="jump" href="#connection">Connection <ArrowDown size={14} /></a>
      </div></header>
      <main className="frame">
        <section className="hero" aria-labelledby="vision">
          <div><p className="eyebrow light">Contract operations</p>
            <h1 id="vision">Every contract.<br/>Every deadline.<br/><em>Zero surprises.</em></h1>
          </div>
          <div className="art" aria-hidden="true">
            <div className="orbit o1" /><div className="orbit o2" />
            <div className="sheet back" /><div className="sheet front">
              <FileCheck2 size={32} strokeWidth={1.5} />
              <i/><i/><i/><div className="signature"><span/><Check size={19}/></div>
            </div><div className="seal"><ShieldCheck size={32} strokeWidth={1.5}/></div>
          </div>
        </section>
        <section id="connection" aria-labelledby="status-title">
          <div className="section-head"><div>
            <p className="eyebrow">System overview</p><h2 id="status-title">Workspace connection</h2>
          </div>
            <button className="refresh" onClick={() => void refresh()} disabled={pending}>
              <RefreshCw size={15} className={pending ? "motion-safe:animate-spin" : ""} /> Refresh
            </button>
          </div>
          <div className="panel">
            <div className="service-row"><div className="service-icon"><Database size={22}/></div>
              <div className="row-body"><h3>Workspace storage</h3><p>Cloudflare D1</p></div>
              <span role="status" className={"pill " + (pending ? "neutral" : ready ? "good" : "warn")}><i/>{state}</span>
            </div>
            <details><summary><div className="service-icon"><Cable size={22}/></div>
              <div className="row-body"><h3>Claude connection</h3><p>Remote MCP endpoint</p></div>
              <ChevronDown size={18} className="chevron"/></summary>
              <div className="endpoint"><code>{window.location.origin}/mcp</code><p>Use the evaluation connector key in Claude’s request headers. Imported contracts await human review.</p></div>
            </details>
          </div>
          <p className="checked"><Activity size={14}/>{status ? "Last checked " + new Date(status.checkedAt).toLocaleTimeString() : failed ? "Unable to reach the status service. Refresh to retry." : "Contacting the status service…"}</p>
        </section>
      </main>
    </div>
  );
}
