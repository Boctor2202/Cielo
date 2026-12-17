import React, { useEffect, useState } from "react";
import { supabase } from "../auth";
import { useApp } from "../state";
import { ToggleRow, Txt } from "./ui";
import { useTheme } from "../theme";

/**
 * The getting-started e-mails (welcome, import and roster tips): on unless the pilot turned them off here, on the
 * site or with the link in an e-mail. Stored on the account (email_preferences). Account e-mails stay.
 */
export function EmailTipsRow() {
  const { t, session } = useApp();
  const c = useTheme();
  const uid = session?.user.id;
  const [tips, setTips] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!supabase || !uid) return;
    let alive = true;
    void supabase
      .from("email_preferences")
      .select("tips")
      .eq("pilot_id", uid)
      .maybeSingle()
      .then(({ data, error: e }) => alive && (e ? setError(true) : setTips(data ? data.tips !== false : true)));
    return () => {
      alive = false;
    };
  }, [uid]);
  if (!uid || !supabase) return null;
  const change = async (v: boolean) => {
    const before = tips;
    setTips(v);
    setError(false);
    const { error: e } = await supabase!.from("email_preferences").upsert({ pilot_id: uid, tips: v, updated_at: new Date().toISOString() }, { onConflict: "pilot_id" });
    if (e) {
      setTips(before);
      setError(true);
    }
  };
  return (
    <>
      <ToggleRow label={t("emails.tips")} hint={t("emails.tipsHint")} value={tips ?? true} onChange={(v) => void change(v)} />
      {error ? <Txt variant="small" color={c.warning}>{t("emails.saveError")}</Txt> : null}
    </>
  );
}
