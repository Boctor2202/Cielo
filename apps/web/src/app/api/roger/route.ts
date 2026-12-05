import Anthropic from "@anthropic-ai/sdk";
import {
  accessFor,
  isDemoAccount,
  cleanFlightDraft,
  cleanProposal,
  isRogerClientTool,
  noCardTrialDays,
  ROGER_MAX_REFUSALS_PER_DAY,
  ROGER_MAX_TURNS,
  ROGER_QUOTA,
  ROGER_TOOLS,
  toLocale,
  type RogerCategory,
  type RogerMessage,
  type RogerReply,
} from "@cielo/core";
import { AI_MODEL, anthropic, reportAiFailure } from "@/lib/server/anthropic";
import { adminDb, isAdminId, userFrom } from "@/lib/server/admin";
import { rateLimited } from "@/lib/places";
import { meterAi, overLimit } from "@/lib/server/usage";
import { asApi, callsignTool, classify, LANG_NAME, lastExchange, questionsIn, REFUSAL, ROGER_SYSTEM, sanitizeHistory, signHistory, toolUses, verifyHistory, weatherTool } from "@/lib/server/roger";

export const dynamic = "force-dynamic";
export const maxDuration = 120;

/**
 * POST /api/roger — one step of a conversation with Roger, the in-app assistant.
 * Body: { locale, framework?, today, history, sig, question? | toolResults? }
 * - question: a new question. It is sorted first (Geardown / aviation / off topic); an off-topic question gets the
 *   fixed refusal without reaching the assistant. Each question counts towards the plan's monthly allowance.
 * - toolResults: the results of the tools the app ran on its own logbook ([{ id, content }]).
 * Returns the signed history, and either the tools the app must run or the final answer. No conversation is kept
 * on the server: only a monthly count of questions and refusals (roger_usage).
 */

type Usage = { used: number; limit: number; paused?: boolean };
const reply = (r: Partial<RogerReply>, status = 200) => Response.json(r, { status, headers: { "Cache-Control": "no-store" } });
const today = () => new Date().toISOString().slice(0, 10);
const month = () => today().slice(0, 7);

/** Roger is on for everyone once the "roger" flag is switched on in Admin; before that, admins and ROGER_PILOT_IDS only. */
async function enabledFor(db: NonNullable<ReturnType<typeof adminDb>>, userId: string): Promise<boolean> {
  if (isAdminId(userId)) return true;
  if ((process.env.ROGER_PILOT_IDS ?? "").split(",").map((s) => s.trim()).includes(userId)) return true;
  const { data } = await db.from("platform_flags").select("enabled").eq("key", "roger").maybeSingle();
  return data?.enabled === true;
}

/** GET /api/roger — whether Roger is on for this pilot, and this month's count (the app shows the button only when on). */
export async function GET(req: Request) {
  const user = await userFrom(req).catch(() => null);
  if (!user) return reply({ error: "unauthorized" }, 401);
  const db = adminDb();
  if (!db || !process.env.ANTHROPIC_API_KEY) return Response.json({ enabled: false });
  if (!(await enabledFor(db, user.id))) return Response.json({ enabled: false });
  const access = await accessOf(db, user.id);
  const admin = isAdminId(user.id);
  if (!access.has("roger") && !admin) return Response.json({ enabled: false });
  const limit = limitFor(access, admin, isDemoAccount(user.email));
  const { data: row } = await db.from("roger_usage").select("questions, refusal_day, refusals_day").eq("pilot_id", user.id).eq("month", month()).maybeSingle();
  return Response.json(
    { enabled: true, usage: { used: row?.questions ?? 0, limit, paused: row?.refusal_day === today() && (row?.refusals_day ?? 0) >= ROGER_MAX_REFUSALS_PER_DAY } },
    { headers: { "Cache-Control": "no-store" } },
  );
}

type Db = NonNullable<ReturnType<typeof adminDb>>;
async function accessOf(db: Db, userId: string) {
  const { data: p } = await db.from("pilots").select("created_at, trial_started_at, subscription_tier, subscription_expires_at").eq("id", userId).maybeSingle();
  return accessFor(p ? { createdAt: p.trial_started_at ?? p.created_at, subscriptionTier: p.subscription_tier, subscriptionExpiresAt: p.subscription_expires_at } : undefined, {
    signedIn: true,
    noCardTrialDays: noCardTrialDays(process.env.NEXT_PUBLIC_NO_CARD_TRIAL_DAYS),
  });
}
/** The App Review demo account gets the full Max allowance (reviewers ask many questions). */
const limitFor = (access: Awaited<ReturnType<typeof accessOf>>, admin: boolean, demo = false) =>
  admin ? 1000 : demo ? ROGER_QUOTA.premium : access.trial ? ROGER_QUOTA.trial : ROGER_QUOTA.premium;

export async function POST(req: Request) {
  const user = await userFrom(req).catch(() => null);
  if (!user) return reply({ error: "unauthorized" }, 401);
  const db = adminDb();
  if (!db || !process.env.ANTHROPIC_API_KEY) return reply({ error: "not_configured" }, 503);
  if (!(await enabledFor(db, user.id))) return reply({ error: "disabled" }, 403);
  if (await overLimit(`roger:${user.id}`, 40, 60)) return reply({ error: "busy" }, 429);

  const b = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const locale = toLocale(typeof b?.locale === "string" ? b.locale : "en");
  const history = sanitizeHistory(b?.history ?? []);
  if (!history) return reply({ error: "bad_request" }, 400);
  if (!verifyHistory(user.id, history, b?.sig)) return reply({ error: "bad_request" }, 400);

  // plan and allowance, from the account (never from what the app says)
  const access = await accessOf(db, user.id);
  const admin = isAdminId(user.id);
  if (!access.has("roger") && !admin) return reply({ error: "plan" }, 403);
  const limit = limitFor(access, admin, isDemoAccount(user.email));
  const { data: row, error: usageError } = await db.from("roger_usage").select("questions, refusal_day, refusals_day").eq("pilot_id", user.id).eq("month", month()).maybeSingle();
  if (usageError && !admin) return reply({ error: "not_configured" }, 503);
  let usage: Usage = { used: row?.questions ?? 0, limit, paused: row?.refusal_day === today() && (row?.refusals_day ?? 0) >= ROGER_MAX_REFUSALS_PER_DAY };

  const msgs: RogerMessage[] = [...history];
  const last = msgs.at(-1);
  const question = typeof b?.question === "string" ? b.question.trim().slice(0, 2000) : "";
  const count = async (refused: boolean) => {
    const { data } = await db.rpc("roger_count", { p_pilot: user.id, p_refused: refused });
    const r = (Array.isArray(data) ? data[0] : data) as { questions?: number; refusal_day?: string; refusals_day?: number } | null;
    usage = r ? { used: r.questions ?? usage.used + 1, limit, paused: r.refusal_day === today() && (r.refusals_day ?? 0) >= ROGER_MAX_REFUSALS_PER_DAY } : { ...usage, used: usage.used + 1 };
  };
  const done = (answer: NonNullable<RogerReply["answer"]>) => reply({ history: msgs, sig: signHistory(user.id, msgs), answer, usage });

  if (question) {
    if (usage.paused) return reply({ error: "paused", usage }, 429);
    if (usage.used >= limit) return reply({ error: "quota", usage }, 429);
    if (questionsIn(msgs) >= ROGER_MAX_TURNS) return reply({ error: "conversation_full", usage }, 409);
    // the earlier tool calls of the last answer get their (empty) results, then the new question
    const pending = last?.role === "assistant" ? toolUses(last) : [];
    const head = `[app language: ${LANG_NAME[locale]}; today: ${typeof b?.today === "string" ? b.today.slice(0, 10) : today()}; rules: ${typeof b?.framework === "string" ? b.framework.slice(0, 8) : "EASA"}]`;
    msgs.push({ role: "user", content: [...pending.map((u) => ({ type: "tool_result", tool_use_id: u.id, content: "shown to the pilot" })), { type: "text", text: `${head} ${question}` }] });
    let scope;
    try {
      scope = await classify(question, lastExchange(history));
    } catch (e) {
      await reportAiFailure("roger triage", e);
      return reply({ error: e instanceof Anthropic.RateLimitError ? "busy" : "upstream" }, 502);
    }
    if (scope === "off_topic") {
      await count(true);
      // the refusal is written into the history as if Roger had answered, so the conversation stays consistent
      msgs.push({ role: "assistant", content: [{ type: "text", text: REFUSAL[locale] }] });
      return done({ category: "off_topic", text: REFUSAL[locale], refused: true });
    }
    await count(false);
  } else {
    // the results of the tools the app ran (exactly the logbook calls of the last assistant turn); the weather
    // calls of that same turn are run here
    const all = toolUses(last);
    const calls = all.filter((u) => isRogerClientTool(u.name));
    const results = Array.isArray(b?.toolResults) ? (b.toolResults as { id?: unknown; content?: unknown }[]) : [];
    if (last?.role !== "assistant" || !calls.length || results.length !== calls.length || !calls.every((c) => results.some((r) => r.id === c.id))) return reply({ error: "bad_request" }, 400);
    msgs.push({
      role: "user",
      content: await Promise.all(
        all.map(async (c) => {
          if (c.name === "weather") return { type: "tool_result", tool_use_id: c.id, content: await weatherTool(c.input) };
          if (c.name === "callsign_now") return { type: "tool_result", tool_use_id: c.id, content: await callsignTool(c.input) };
          const r = results.find((x) => x.id === c.id);
          return { type: "tool_result", tool_use_id: c.id, content: typeof r?.content === "string" ? r.content.slice(0, 12_000) : "{}" };
        }),
      ),
    });
  }

  // the assistant's turn: server tools (weather) are run here; logbook tools go back to the app
  const client = anthropic();
  for (let step = 0; step < 4; step++) {
    const since = msgs.length - 1 - [...msgs].reverse().findIndex((m) => m.role === "user" && Array.isArray(m.content) && (m.content as { type?: string }[]).some((x) => x.type === "text"));
    if (msgs.length - since > 12) break; // too many tool rounds for one question
    let res;
    try {
      res = await client.beta.messages.create({
        model: AI_MODEL,
        max_tokens: 4000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "low" },
        system: [{ type: "text", text: ROGER_SYSTEM, cache_control: { type: "ephemeral" } }],
        tools: ROGER_TOOLS as unknown as Anthropic.Beta.BetaTool[],
        messages: asApi(msgs),
      });
    } catch (e) {
      await reportAiFailure("roger", e);
      return reply({ error: e instanceof Anthropic.RateLimitError ? "busy" : "upstream", usage }, 502);
    }
    meterAi("roger.answer", res.usage);
    msgs.push({ role: "assistant", content: res.content as unknown as Record<string, unknown>[] });
    if (res.stop_reason === "refusal") return done({ category: "off_topic", text: REFUSAL[locale], refused: true });

    const calls = toolUses(msgs.at(-1));
    const answer = calls.find((c) => c.name === "answer");
    if (answer) {
      const category = (["logbook", "app", "aviation", "weather", "off_topic"].includes(String(answer.input.category)) ? answer.input.category : "aviation") as RogerCategory;
      const refused = category === "off_topic";
      const text = refused ? REFUSAL[locale] : String(answer.input.text ?? "").slice(0, 4000);
      const sources = Array.isArray(answer.input.sources) ? answer.input.sources.map(String).slice(0, 8) : undefined;
      const idea = typeof answer.input.ideaForTeam === "string" ? answer.input.ideaForTeam.slice(0, 500) : undefined;
      const flightDraft = refused ? undefined : cleanFlightDraft(answer.input.flightDraft);
      const proposal = refused ? undefined : cleanProposal(answer.input.proposal);
      return done({ category, text, sources, ideaForTeam: idea, refused, ...(flightDraft ? { flightDraft } : {}), ...(proposal ? { proposal } : {}) });
    }
    const client_ = calls.filter((c) => isRogerClientTool(c.name));
    const server = calls.filter((c) => c.name === "weather" || c.name === "callsign_now");
    if (client_.length) return reply({ history: msgs, sig: signHistory(user.id, msgs), toolCalls: client_, usage });
    if (server.length) {
      msgs.push({ role: "user", content: await Promise.all(server.map(async (s) => ({ type: "tool_result", tool_use_id: s.id, content: s.name === "weather" ? await weatherTool(s.input) : await callsignTool(s.input) }))) });
      continue;
    }
    // a plain-text reply (no answer tool): accepted, the question already passed the triage
    const text = (res.content as { type: string; text?: string }[]).filter((c) => c.type === "text").map((c) => c.text ?? "").join("\n").trim();
    if (text) return done({ category: "aviation", text: text.slice(0, 4000) });
    break;
  }
  return reply({ error: "upstream", usage }, 502);
}
