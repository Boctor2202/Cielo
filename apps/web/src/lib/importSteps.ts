"use client";

import type { ImportFileType, ImportStep } from "@cielo/core";
import { apiFetch } from "./report";
import { supabase } from "./supabase";

let queue: Promise<unknown> = Promise.resolve();
let type: ImportFileType | undefined;

/**
 * How far an import went, for a signed-in pilot: the step, the kind of file and an error code, nothing of the
 * document. One after the other, so they are stored in order; never in the way of the import. Not sent when the
 * browser asks not to be tracked.
 */
export function importStep(step: ImportStep, more: { type?: ImportFileType; error?: string } = {}) {
  const n = navigator as Navigator & { globalPrivacyControl?: boolean };
  if (n.globalPrivacyControl || n.doNotTrack === "1") return;
  if (step === "open") type = undefined;
  if (more.type) type = more.type;
  const body = JSON.stringify({ step, type, error: more.error, platform: "web" });
  queue = queue
    .then(async () => {
      if (!(await supabase()?.auth.getSession())?.data.session) return;
      await apiFetch("/api/import-step", { method: "POST", body, keepalive: true });
    })
    .catch(() => undefined);
}
