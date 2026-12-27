import { Platform } from "react-native";
import type { ImportFileType, ImportStep } from "@cielo/core";
import { API_URL } from "./api";
import { supabase } from "./auth";

let queue: Promise<unknown> = Promise.resolve();
let type: ImportFileType | undefined;

/**
 * How far an import went, for a signed-in pilot: the step, the kind of file and an error code, nothing of the
 * document. One after the other, so they are stored in order; never in the way of the import.
 */
export function importStep(step: ImportStep, more: { type?: ImportFileType; error?: string } = {}) {
  if (step === "open") type = undefined;
  if (more.type) type = more.type;
  const body = JSON.stringify({ step, type, error: more.error, platform: Platform.OS });
  queue = queue
    .then(async () => {
      const token = (await supabase?.auth.getSession())?.data.session?.access_token;
      if (!token) return;
      await fetch(`${API_URL}/api/import-step`, { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` }, body });
    })
    .catch(() => undefined);
}
