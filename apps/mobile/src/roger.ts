import { useEffect, useState } from "react";
import type { RogerReply } from "@cielo/core";
import { API_URL } from "./api";

export type RogerStatus = { enabled: boolean; usage?: NonNullable<RogerReply["usage"]> };

let cached: { token: string; at: number; status: RogerStatus } | null = null;

/** Whether Roger is on for this account (asked to the server, kept 10 minutes). */
export function useRogerStatus(token: string | undefined): [RogerStatus | null, (s: RogerStatus) => void] {
  const [status, setStatus] = useState<RogerStatus | null>(cached && cached.token === token ? cached.status : null);
  useEffect(() => {
    if (!token) return setStatus(null);
    if (cached && cached.token === token && Date.now() - cached.at < 600_000) return setStatus(cached.status);
    fetch(`${API_URL}/api/roger`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.ok ? (r.json() as Promise<RogerStatus>) : { enabled: false }))
      .then((s) => {
        cached = { token, at: Date.now(), status: s };
        setStatus(s);
      })
      .catch(() => setStatus({ enabled: false }));
  }, [token]);
  const update = (s: RogerStatus) => {
    if (token) cached = { token, at: Date.now(), status: s };
    setStatus(s);
  };
  return [status, update];
}

/** One call to /api/roger. */
export async function postRoger(token: string, body: Record<string, unknown>): Promise<RogerReply> {
  const r = await fetch(`${API_URL}/api/roger`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body: JSON.stringify(body) });
  return (await r.json().catch(() => ({ error: "upstream" }))) as RogerReply;
}
