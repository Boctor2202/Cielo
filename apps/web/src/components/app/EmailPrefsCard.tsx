"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { supabase } from "@/lib/supabase";
import { useCloud } from "@/lib/cloud";
import { Card, Toggle } from "./ui";

/**
 * The getting-started e-mails (welcome, import and roster tips): on unless the pilot turned them off here or with the
 * link in an e-mail. Stored on the account (email_preferences), not in the logbook. Account e-mails stay.
 */
export function EmailPrefsCard() {
  const t = useTranslations("emails");
  const cloud = useCloud();
  const uid = cloud.session?.user.id;
  const [tips, setTips] = useState<boolean | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const sb = supabase();
    if (!sb || !uid) return;
    let alive = true;
    void sb
      .from("email_preferences")
      .select("tips")
      .eq("pilot_id", uid)
      .maybeSingle()
      .then(({ data, error: e }) => alive && (e ? setError(true) : setTips(data ? data.tips !== false : true)));
    return () => {
      alive = false;
    };
  }, [uid]);
  if (!uid) return null;
  const change = async (v: boolean) => {
    const sb = supabase();
    if (!sb) return;
    const before = tips;
    setTips(v);
    setError(false);
    const { error: e } = await sb.from("email_preferences").upsert({ pilot_id: uid, tips: v, updated_at: new Date().toISOString() }, { onConflict: "pilot_id" });
    if (e) {
      setTips(before);
      setError(true);
    }
  };
  return (
    <Card title={t("cardTitle")}>
      <Toggle checked={tips ?? true} disabled={tips === null} onChange={(v) => void change(v)} label={t("tips")} />
      <p className="mt-2 text-xs text-muted">{t("tipsHint")}</p>
      {error && <p className="mt-2 text-xs text-[var(--warning)]">{t("saveError")}</p>}
    </Card>
  );
}
