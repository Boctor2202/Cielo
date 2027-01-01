"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { useCloud } from "@/lib/cloud";
import { Card, Toggle } from "./ui";

interface Prefs {
  tips: boolean;
  documents: boolean;
}

/**
 * The e-mails we send on our own initiative: tips and trial reminders, and the licence and medical alerts. Each is on
 * unless the pilot turned it off here, or with the unsubscribe link in an e-mail. Stored on the account
 * (email_preferences). Sign-in and signature e-mails stay.
 */
export function EmailPrefsCard() {
  const t = useTranslations("emails");
  const cloud = useCloud();
  const uid = cloud.session?.user.id;
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const sb = supabase();
    if (!sb || !uid) return;
    let alive = true;
    void sb
      .from("email_preferences")
      .select("tips, documents")
      .eq("pilot_id", uid)
      .maybeSingle()
      .then(({ data, error: e }) => alive && (e ? setError(true) : setPrefs({ tips: data?.tips !== false, documents: data?.documents !== false })));
    return () => {
      alive = false;
    };
  }, [uid]);
  if (!uid) return null;
  const change = async (patch: Partial<Prefs>) => {
    const sb = supabase();
    if (!sb) return;
    const before = prefs;
    setPrefs((x) => (x ? { ...x, ...patch } : x));
    setError(false);
    const { error: e } = await sb.from("email_preferences").upsert({ pilot_id: uid, ...patch, updated_at: new Date().toISOString() }, { onConflict: "pilot_id" });
    if (e) {
      setPrefs(before);
      setError(true);
    }
  };
  return (
    <Card title={t("cardTitle")}>
      <Toggle checked={prefs?.tips ?? true} disabled={!prefs} onChange={(v) => void change({ tips: v })} label={t("tips")} />
      <p className="mb-4 mt-2 text-xs text-muted">{t("tipsHint")}</p>
      <Toggle checked={prefs?.documents ?? true} disabled={!prefs} onChange={(v) => void change({ documents: v })} label={t("documents")} />
      <p className="mt-2 text-xs text-muted">{t("documentsHint")}</p>
      {error && <p className="mt-2 text-xs text-[var(--warning)]">{t("saveError")}</p>}
    </Card>
  );
}
