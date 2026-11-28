import { useState, useEffect, type ReactNode } from "react";
import type { Terms } from "../shared/contracts";
export type Contract = Terms & {
  id: string;
  source: string;
  reviewStatus: string;
  version: number;
  annualizedMinor: number | null;
  cancellationDeadline: string | null;
  daysUntilCancellation: number | null;
  cancellationUrgency: string;
  updatedAt: string;
  createdAt: string;
};
export type Page<T> = { data: T[]; page: { total: number } };
export type EventRow = {
  source: "mcp" | "manual";
  id: string;
  type: string;
  actor: string;
  createdAt: string;
  title?: string;
  contractId: string;
};
export async function api<T>(
  path: string,
  method = "GET",
  body?: unknown,
  key?: string,
): Promise<T> {
  const response = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-CSRF-Token": sessionStorage.getItem("rg.csrf") ?? "",
      ...(key ? { "Idempotency-Key": key } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) {
    if (response.status === 401 && path !== "demo/session")
      window.dispatchEvent(new Event("rg-expired"));
    const errorBody = response.status < 500 && response.headers.get("Content-Type")?.includes("application/json")
      ? await response.json().catch(() => null) : null;
    throw Object.assign(new Error(errorBody?.error ?? "Workspace request failed. Please try again."), {
      status: response.status,
    });
  }
  return response.json();
}
export function Load<T>({
  path,
  children,
}: {
  path: string;
  children: (value: T) => ReactNode;
}) {
  const [result, set] = useState<{ path: string; value?: T; error?: string }>({
    path: "",
  });
  const [attempt, retry] = useState(0);
  useEffect(() => {
    let alive = true;
    api<T>(path)
      .then((value) => alive && set({ path, value }))
      .catch((e) => alive && set({ path, error: e.message }));
    return () => {
      alive = false;
    };
  }, [path, attempt]);
  if (result.path !== path)
    return (
      <div className="skeleton" role="status">
        Loading workspace data…
      </div>
    );
  if (result.error)
    return (
      <p role="alert">
        {result.error}{" "}
        <button
          onClick={() => {
            set({ path: "" });
            retry(attempt + 1);
          }}
        >
          Retry
        </button>
      </p>
    );
  return <>{children(result.value!)}</>;
}
export function money(n: number | string | null, c: string | null) {
  if (n === null || !c) return "Unknown";
  const digits = c === "JPY" ? 0 : c === "KWD" ? 3 : 2;
  const v = BigInt(n),
    scale = 10n ** BigInt(digits);
  return (
    c +
    " " +
    (v / scale).toLocaleString("en-US") +
    (digits ? "." + String(v % scale).padStart(digits, "0") : "")
  );
}
export const today = () => new Date().toISOString().slice(0, 10);
export const day = (n: number) =>
  new Date(Date.parse(today()) + n * 86400000).toISOString().slice(0, 10);
export function Pager({
  offset,
  total,
  change,
  limit = 10,
}: {
  offset: number;
  total: number;
  change: (n: number) => void;
  limit?: number;
}) {
  return (
    <footer>
      <span>
        {total ? offset + 1 : 0}–{Math.min(total, offset + limit)} of {total}
      </span>
      <button disabled={!offset} onClick={() => change(offset - limit)}>
        Previous
      </button>
      <button
        disabled={offset + limit >= total}
        onClick={() => change(offset + limit)}
      >
        Next
      </button>
    </footer>
  );
}
export function Badge({ value }: { value: string }) {
  return <span className={"badge " + value}>{value.replaceAll("_", " ")}</span>;
}
export function Link({ c }: { c: Pick<Contract, "id" | "title"> }) {
  return <a href={"#contracts/" + c.id}>{c.title}</a>;
}
export function History({ id }: { id?: string }) {
  const [offset, set] = useState(0);
  return (
    <section className="panel">
      <h2>{id ? "Contract activity" : "Workspace activity"}</h2>
      <Load<Page<EventRow>>
        path={
          (id ? "contracts/" + id + "/events" : "activity") +
          "?limit=10&offset=" +
          offset
        }
      >
        {(r) => (
          <>
            {r.data.map((e) => (
              <article key={e.id}>
                <div>
                  <strong>
                    {e.title ? (
                      <a href={"#contracts/" + e.contractId}>{e.title}</a>
                    ) : (
                      "Contract"
                    )}{" "}
                    · {e.type}
                  </strong>
                  <small>{e.source === "mcp" ? "MCP connector" : "Human evaluator"} · {e.actor}</small>
                </div>
                <time>{new Date(e.createdAt).toLocaleString()}</time>
              </article>
            ))}
            {!r.data.length && <p>No activity recorded.</p>}
            <Pager offset={offset} total={r.page.total} change={set} />
          </>
        )}
      </Load>
    </section>
  );
}
