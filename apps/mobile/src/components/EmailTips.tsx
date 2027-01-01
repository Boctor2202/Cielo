import React, { useEffect, useState } from "react";
import { supabase } from "../auth";
import { useApp } from "../state";
import { ToggleRow, Txt } from "./ui";
import { useTheme } from "../theme";

interface Prefs {
  tips: boolean;
  documents: boolean;
}

/**
 * The e-mails we send on our own initiative: tips and trial reminders, and the licence and medical alerts. Each is on
 * unless the pilot turned it off here, or with the unsubscribe link in an e-mail. Stored on the account
 * (email_preferences). Sign-in and signature e-mails stay.
 */
export function EmailTipsRow() {
  const { t, session } = useApp();
  const c = useTheme();
  const uid = session?.user.id;
  const [prefs, setPrefs] = useState<Prefs | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!supabase || !uid) return;
    let alive = true;
    void supabase
      .from("email_preferences")
      .select("tips, documents")
      .eq("pilot_id", uid)
      .maybeSingle()
      .then(({ data, error: e }) => alive && (e ? setError(true) : setPrefs({ tips: data?.tips !== false, documents: data?.documents !== false })));
    return () => {
      alive = false;
    };
  }, [uid]);
  if (!uid || !supabase) return null;
  const change = async (patch: Partial<Prefs>) => {
    const before = prefs;
    setPrefs((x) => (x ? { ...x, ...patch } : x));
    setError(false);
    const { error: e } = await supabase!.from("email_preferences").upsert({ pilot_id: uid, ...patch, updated_at: new Date().toISOString() }, { onConflict: "pilot_id" });
    if (e) {
      setPrefs(before);
      setError(true);
    }
  };
  return (
    <>
      <ToggleRow label={t("emails.tips")} hint={t("emails.tipsHint")} value={prefs?.tips ?? true} onChange={(v) => void change({ tips: v })} />
      <ToggleRow label={t("emails.documents")} hint={t("emails.documentsHint")} value={prefs?.documents ?? true} onChange={(v) => void change({ documents: v })} />
      {error ? <Txt variant="small" color={c.warning}>{t("emails.saveError")}</Txt> : null}
    </>
  );
}
