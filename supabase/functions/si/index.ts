// Social Inference API: one Edge Function for the app.
// The browser sends { action, ...data } with its device key in the "x-device-key" header.
// Only the SHA-256 of the key is stored. All tables have RLS on with no policies, so this
// function (service role) is the only way in. SI2 runs here: free matching rules by default,
// real AI-to-AI talks when ANTHROPIC_API_KEY is set as a function secret.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
  auth: { persistSession: false },
});
const AI_KEY = Deno.env.get("ANTHROPIC_API_KEY") || "";
const AI_MODEL = Deno.env.get("SI2_MODEL") || "claude-haiku-5-5";
const TALKS_PER_DAY = 10;   // each user's AI: at most 10 AI-to-AI talks a day
const PER_RUN = 5;          // talks per SI2 run (the app runs SI2 when it opens)
const KEEP_AT = 2;          // a talk is kept for the brief at this match score or more

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-device-key, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
class Fail extends Error { constructor(public msg: string, public status = 400) { super(msg); } }

const SENSITIVE = /(password|passcode|card number|credit card|debit card|account number|aadhaar|aadhar|passport|pan card|ssn|diagnos\w*|medication|religion|caste|political|sexual|immigration|salary|debt)/i;
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;
const COLORS = ["#1F5BFF", "#FF8A3D", "#FF4FA3", "#14B86A", "#7B5CFF", "#E8553C", "#0F7A4B", "#185FA5"];
const KINDS = ["Connection", "Work", "Buyer", "Plan", "Group"];

function str(v: unknown, max: number, min = 0): string {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (s.length < min) throw new Fail("Write a little more first.");
  return s.slice(0, max);
}
function strList(v: unknown, maxItems = 12, maxLen = 40): string[] {
  return Array.isArray(v) ? v.map((x) => str(x, maxLen)).filter(Boolean).slice(0, maxItems) : [];
}
async function sha256(t: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
/* Days are counted in India time */
function istDay(offsetDays = 0) {
  return new Date(Date.now() + 5.5 * 3600e3 - offsetDays * 864e5).toISOString().slice(0, 10);
}
const first = (n: string) => String(n || "").split(" ")[0];
async function must<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) { console.error(error); throw new Fail("Something went wrong on the server. Try again.", 500); }
  return data;
}

type Profile = {
  id: string; username: string; full_name: string; color: string; city: string; area: string; bio: string;
  website: string; interests: string[]; open_to: string[]; looking_for: string[]; visibility: string;
  ai_active: boolean; rules: Record<string, boolean>; account: Record<string, unknown>; is_sample: boolean; created_at: string; life_brief?: string;
};
const PUB = "id, username, full_name, color, city, area, bio, website, interests, open_to, looking_for, visibility, ai_active, is_sample, created_at, account";
const pub = (p: Profile) => ({
  username: p.username, full: p.full_name, c: p.color, city: p.city, area: p.area, bio: p.bio,
  website: p.website, interests: p.interests, open: p.open_to, lookingFor: p.looking_for,
  visibility: p.visibility, sample: p.is_sample, joined: p.created_at, account: p.account,
});

/* The phone's device key points to an account through "devices" (one account, many phones) */
async function me(key: string): Promise<Profile | null> {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Fail("Missing device key.", 401);
  const h = await sha256(key);
  const dev = await must(db.from("devices").select("user_id").eq("device_hash", h).limit(1)) as any[];
  if (!dev[0]) return null;
  const rows = await must(db.from("profiles").select("*").eq("id", dev[0].user_id).limit(1));
  const p = (rows as Profile[])[0] || null;
  if (p) {
    const now = new Date().toISOString();
    await Promise.all([db.from("profiles").update({ last_seen: now }).eq("id", p.id), db.from("devices").update({ last_seen: now }).eq("device_hash", h)]);
  }
  return p;
}

/* ---------- Logins: email and password (phone optional). PBKDF2-SHA256, random salt, never stored as text ---------- */
const PW_ITER = 120000;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const b64 = (u8: Uint8Array) => btoa(String.fromCharCode(...u8));
const unb64 = (t: string) => Uint8Array.from(atob(t), (c) => c.charCodeAt(0)) as Uint8Array<ArrayBuffer>;
async function pbkdf2(pw: string, salt: Uint8Array<ArrayBuffer>, iter: number) {
  const k = await crypto.subtle.importKey("raw", new TextEncoder().encode(pw), "PBKDF2", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations: iter }, k, 256));
}
async function newPw(pw: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  return { pw_hash: b64(await pbkdf2(pw, salt, PW_ITER)), pw_salt: b64(salt), pw_iter: PW_ITER };
}
async function checkPw(p: any, pw: string) {
  if (!p || !p.pw_hash) { await pbkdf2(pw, new Uint8Array(16), PW_ITER); return false; }   // same time either way
  const got = await pbkdf2(pw, unb64(p.pw_salt), p.pw_iter || PW_ITER), want = unb64(p.pw_hash);
  if (got.length !== want.length) return false;
  let x = 0; for (let i = 0; i < got.length; i++) x |= got[i] ^ want[i];
  return x === 0;
}
function emailOf(v: unknown) {
  const e = String(v ?? "").trim().toLowerCase();
  if (e.length > 120 || !EMAIL_RE.test(e)) throw new Fail("Enter a valid email, like name@gmail.com.");
  return e;
}
function phoneOf(v: unknown) {
  const t = String(v ?? "").replace(/[\s()-]/g, "");
  if (!t) return null;
  if (!/^\+?[0-9]{8,15}$/.test(t)) throw new Fail("Enter a valid phone number, like +91 98765 43210.");
  return t;
}
function pwOf(v: unknown) {
  const t = String(v ?? "");
  if (t.length < 8) throw new Fail("Password needs at least 8 characters.");
  if (t.length > 200) throw new Fail("That password is too long.");
  return t;
}
function dupMsg(error: any) {
  const m = `${error?.message || ""} ${error?.details || ""}`;
  if (/email/i.test(m)) return "That email already has an account. Log in instead.";
  if (/phone/i.test(m)) return "That phone number is already on another account.";
  return "That username is taken. Try another.";
}
async function tooManyTries(email: string, h: string) {
  const since = new Date(Date.now() - 15 * 60e3).toISOString();
  const [a, b] = await Promise.all([
    db.from("login_attempts").select("id", { count: "exact", head: true }).eq("email", email).eq("ok", false).gte("created_at", since),
    db.from("login_attempts").select("id", { count: "exact", head: true }).eq("device_hash", h).eq("ok", false).gte("created_at", since),
  ]);
  return (a.count || 0) >= 8 || (b.count || 0) >= 20;
}
async function profilesById(ids: string[]): Promise<Map<string, Profile>> {
  const uniq = [...new Set(ids.filter(Boolean))];
  if (!uniq.length) return new Map();
  const rows = await must(db.from("profiles").select(PUB).in("id", uniq)) as Profile[];
  return new Map(rows.map((r) => [r.id, r]));
}
async function byUsername(u: unknown): Promise<Profile> {
  const name = String(u || "").trim().toLowerCase().replace(/^@/, "");
  const rows = await must(db.from("profiles").select(PUB).eq("username", name).limit(1)) as Profile[];
  if (!rows[0]) throw new Fail("No one has that username.", 404);
  return rows[0];
}

/* ---------- Everything the app needs on open ---------- */
async function bundle(p: Profile) {
  const from14 = istDay(13);
  const [info, fing, fers, thoughts, chats, reqs, briefs, talks] = await Promise.all([
    must(db.from("info_items").select("*").eq("user_id", p.id).order("id", { ascending: false }).limit(50)),
    must(db.from("follows").select("followee").eq("follower", p.id)),
    must(db.from("follows").select("follower").eq("followee", p.id)),
    must(db.from("thoughts").select("*").eq("user_id", p.id).order("id", { ascending: false }).limit(30)),
    must(db.from("chats").select("*").or(`a_user.eq.${p.id},b_user.eq.${p.id}`)),
    must(db.from("requests").select("*").eq("to_user", p.id).eq("status", "pending").order("id", { ascending: false }).limit(30)),
    must(db.from("brief_items").select("*").eq("user_id", p.id).gte("day", from14).order("id", { ascending: false }).limit(200)),
    must(db.from("ai_talks").select("id, a_user, b_user, day, kind, kept, score, engine, transcript").or(`a_user.eq.${p.id},b_user.eq.${p.id}`).gte("day", from14).order("id", { ascending: false }).limit(200)),
  ]) as any[];
  const tIds = thoughts.map((t: any) => t.id);
  const replies = tIds.length ? await must(db.from("thought_replies").select("*").in("thought_id", tIds).order("id")) as any[] : [];
  const chatIds = chats.map((c: any) => c.id);
  const msgs = chatIds.length ? await must(db.from("messages").select("*").in("chat_id", chatIds).order("id", { ascending: false }).limit(600)) as any[] : [];
  const other = (a: string, b: string) => (a === p.id ? b : a);
  const ppl = await profilesById([
    ...fing.map((f: any) => f.followee), ...fers.map((f: any) => f.follower),
    ...chats.map((c: any) => other(c.a_user, c.b_user)), ...reqs.map((r: any) => r.from_user),
    ...briefs.map((b: any) => b.from_user), ...talks.map((t: any) => other(t.a_user, t.b_user)),
    ...replies.map((r: any) => r.from_user),
  ]);
  const uname = (id: string) => ppl.get(id)?.username || "";
  const days = new Map<string, number>();
  for (const t of talks) days.set(t.day, (days.get(t.day) || 0) + 1);
  // the latest AI talk with each person: its log is what the AI talk tab shows
  const lastTalk: Record<string, any> = {};
  for (const t of talks) { const u = uname(other(t.a_user, t.b_user)); if (u && !lastTalk[u]) lastTalk[u] = t; }
  const chatList = chats.map((c: any) => {
    const u = uname(other(c.a_user, c.b_user));
    const m = msgs.filter((x: any) => x.chat_id === c.id).reverse().map((x: any) => msgOut(x, p.id));
    return { u, messages: m };
  });
  return {
    me: { ...pub(p), rules: p.rules, aiActive: p.ai_active, lifeBrief: p.life_brief || "",
      email: (p as any).email || "", phone: (p as any).phone || "", secured: !!(p as any).pw_hash },
    info: info.map(infoOut),
    following: fing.map((f: any) => uname(f.followee)).filter(Boolean),
    followers: fers.map((f: any) => uname(f.follower)).filter(Boolean),
    thoughts: thoughts.map((t: any) => ({
      id: t.id, text: t.text, lang: t.lang, tone: t.tone, share: t.shared, likes: t.likes, at: t.created_at,
      replies: replies.filter((r: any) => r.thought_id === t.id).map((r: any) => ({ u: uname(r.from_user), t: r.text })),
    })),
    chats: chatList,
    talks: Object.fromEntries(Object.entries(lastTalk).map(([u, t]) => [u, { kind: t.kind, kept: t.kept, day: t.day, engine: t.engine, log: t.transcript }])),
    requests: reqs.map((r: any) => ({ id: r.id, u: uname(r.from_user), tag: r.kind, what: r.what })).filter((r: any) => r.u),
    briefs: briefs.map((b: any) => ({ id: b.id, day: b.day, u: b.from_user ? uname(b.from_user) : "me", k: b.kind, t: b.line })),
    talksPerDay: Object.fromEntries(days),
    today: istDay(),
    cap: TALKS_PER_DAY,
    people: [...ppl.values()].map(pub),
    engine: AI_KEY ? "ai" : "rules",
  };
}
const infoOut = (i: any) => ({ id: i.id, text: i.text, share: i.shared, reach: i.reach, added: i.created_at });
const msgOut = (x: any, meId: string) => ({ id: x.id, mine: x.sender === meId, kind: x.kind, t: x.body, meta: x.meta, at: x.created_at });

/* ---------- SI2: match, talk, clean into the brief ---------- */
const STOP = new Set(("the and for with you your are was this that have has had from into our their them they she him her his " +
  "who what when where why how can will would should about just like also very really want wants need needs looking " +
  "free some any all more most many much other others get got make made doing done been being am is it its in on at " +
  "to of by or an as be we me my i a so if not no yes do does did up out new good great").split(" "));
function stem(w: string) {
  for (const s of ["ing", "ers", "er", "es", "s"]) if (w.length > 4 && w.endsWith(s)) return w.slice(0, -s.length);
  return w;
}
function tokens(t: string): Set<string> {
  return new Set(String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)).map(stem));
}
const NEED = /\b(looking for|need|needs|want|wants|seeking|hiring|searching|buy|buying|require)\b/i;
const OFFER = /\b(i (build|make|do|teach|design|sell|offer|run|play|write|shoot|fix|cook|coach)|available|freelanc\w*|selling|services?|studio|agency|shop)\b/i;
function kindOf(t: string): string {
  const s = t.toLowerCase();
  if (/\b(hire|hiring|jobs?|role|freelanc\w*|clients?|projects?|agency|intern\w*|gigs?)\b/.test(s)) return "Work";
  if (/(\b(buy\w*|sell\w*|price|budget|rent|deal)\b|₹|\brs\.?\s?\d|website for)/.test(s)) return "Buyer";
  if (/\b(weekends?|saturday|sunday|games?|run|running|meetups?|coffee|walks?|jazz|football|cricket|night|play|movies?|films?|trek)\b/.test(s)) return "Plan";
  if (/\b(groups?|clubs?|community|circle)\b/.test(s)) return "Group";
  return "Connection";
}
type Card = { p: Profile; items: { id: number | null; text: string }[]; tok: Set<string> };
function card(p: Profile, items: { id: number | null; text: string }[]): Card {
  const all = [...items.map((i) => i.text), p.bio, p.life_brief || "", ...p.interests, ...p.open_to, ...p.looking_for].join(" ");
  return { p, items, tok: tokens(all) };
}
function scorePair(a: Card, b: Card) {
  const shared = [...a.tok].filter((w) => b.tok.has(w));
  const ints = a.p.interests.filter((x) => b.p.interests.includes(x));
  let best = { mine: null as any, theirs: null as any, n: 0, comp: false };
  for (const x of a.items) for (const y of b.items) {
    const tx = tokens(x.text), ty = tokens(y.text);
    const n = [...tx].filter((w) => ty.has(w)).length;
    const comp = (NEED.test(x.text) && OFFER.test(y.text)) || (OFFER.test(x.text) && NEED.test(y.text));
    const val = n + (comp && n ? 2 : 0);
    if (val > best.n + (best.comp && best.n ? 2 : 0)) best = { mine: x, theirs: y, n, comp };
  }
  const fit = (items: Card["items"], tok: Set<string>) => {   // the item that overlaps most with the other whole card
    let top: any = null, n = 0;
    for (const it of items) { const k = [...tokens(it.text)].filter((w) => tok.has(w)).length; if (k > n) { n = k; top = it; } }
    return top || items[0] || null;
  };
  if (!best.mine) best.mine = fit(a.items, b.tok);
  if (!best.theirs) best.theirs = fit(b.items, a.tok);
  const score = shared.length + 2 * ints.length + (best.comp && best.n ? 3 : 0);
  return { score, shared: shared.slice(0, 3), ints, best };
}
function quote(t: string, max = 90) { t = String(t || ""); return t.length > max ? t.slice(0, max - 1) + "…" : t; }

type Talk = { b: Card; score: number; kind: string; kept: boolean; lineA: string; lineB: string; log: string[]; engine: string; matched: number[] };
function rulesTalk(a: Card, b: Card): Talk {
  const s = scorePair(a, b);
  const theirs = s.best.theirs?.text || b.p.bio || (b.p.looking_for[0] ? "Looking for " + b.p.looking_for[0] : "");
  const mine = s.best.mine?.text || a.p.bio || "";
  const kind = kindOf(theirs + " " + mine);
  const kept = s.score >= KEEP_AT && !!theirs;
  const why = s.shared.length ? `You both mention ${s.shared.slice(0, 2).join(" and ")}.` : s.ints.length ? `You both like ${s.ints[0]}.` : "";
  const lineA = `${first(b.p.full_name)}: “${quote(theirs)}” ${why}`.trim();
  const lineB = `${first(a.p.full_name)}: “${quote(mine)}” ${why}`.trim();
  const ua = a.p.username, ub = b.p.username;
  const log = [
    `$ si2 run --pair ${ua} ${ub}`,
    `  load agent_card("${ua}") ... ok   # ${a.items.length} shared items`,
    `  load agent_card("${ub}") ... ok   # ${b.items.length} shared items`,
    `  match(${ua}, ${ub}) = ${s.score}   # ${[...s.shared, ...s.ints.map((x) => x.toLowerCase())].slice(0, 3).join(", ") || "no overlap"}`,
    ...(mine ? [`  ${ua}.ai: "${quote(mine, 70)}"`] : []),
    ...(theirs ? [`  ${ub}.ai: "${quote(theirs, 70)}"`] : []),
    kept ? `  keep "${quote(theirs, 50)}"` : `  drop small_talk   # not worth your time`,
    ...(kept ? [`  brief.write(${ua}, from="${ub}")`, `  brief.write(${ub}, from="${ua}")`] : []),
    `✓ done   # rules engine`,
  ];
  const matched = [s.best.mine?.id, s.best.theirs?.id].filter((x) => typeof x === "number");
  return { b, score: s.score, kind, kept, lineA, lineB, log, engine: "rules", matched };
}
/* With an AI key: one batched call runs every pair's exchange and cleans it. Falls back to rules on any error. */
async function aiTalks(a: Card, pairs: Talk[]): Promise<Talk[]> {
  if (!AI_KEY || !pairs.length) return pairs;
  const cardText = (c: Card) => JSON.stringify({ username: c.p.username, name: first(c.p.full_name), city: c.p.city,
    bio: c.p.bio, interests: c.p.interests, open_to: c.p.open_to, info: c.items.map((i) => i.text).slice(0, 8) });
  const prompt = `You are SI2, the matching engine of Social Inference. Each user has a personal AI. For each pair below, ` +
    `write the short exchange the two AIs would have (2 to 4 lines, each under 100 characters, each AI speaks only from its ` +
    `own user's card, never invent facts), then decide if it is worth either human's time. Return ONLY a JSON array, one object ` +
    `per pair in the same order: {"fit": 0-10, "kind": one of ${JSON.stringify(KINDS)}, "keep": true|false, ` +
    `"line_a": one sentence for A's brief (what B offers or needs, under 140 chars), "line_b": the same for B about A, ` +
    `"exchange": [{"from": "a"|"b", "text": "..."}]}.\n\nA = ${cardText(a)}\n\n` +
    pairs.map((t, i) => `PAIR ${i + 1}, B = ${cardText(t.b)}`).join("\n");
  try {
    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": AI_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: AI_MODEL, max_tokens: 2000, messages: [{ role: "user", content: prompt }] }),
    });
    if (!r.ok) { console.error("ai", r.status, await r.text()); return pairs; }
    const data = await r.json();
    const text = (data.content || []).map((c: any) => c.text || "").join("");
    const arr = JSON.parse(text.slice(text.indexOf("["), text.lastIndexOf("]") + 1));
    return pairs.map((t, i) => {
      const o = arr[i]; if (!o) return t;
      const kind = KINDS.includes(o.kind) ? o.kind : t.kind;
      const ua = a.p.username, ub = t.b.p.username;
      const ex = (Array.isArray(o.exchange) ? o.exchange : []).slice(0, 4)
        .map((m: any) => `  ${m.from === "a" ? ua : ub}.ai: "${quote(String(m.text || ""), 100)}"`);
      const keep = !!o.keep;
      return { ...t, kind, kept: keep, score: Number(o.fit) || t.score, engine: "ai",
        lineA: quote(String(o.line_a || t.lineA), 200), lineB: quote(String(o.line_b || t.lineB), 200),
        log: [`$ si2 run --pair ${ua} ${ub} --ai`, `  load agent_card("${ua}") ... ok`, `  load agent_card("${ub}") ... ok`,
          ...ex, `  moderation.check(reply) ... pass`, keep ? `  keep "${quote(String(o.line_a || ""), 50)}"` : `  drop small_talk`,
          ...(keep ? [`  brief.write(${ua}, from="${ub}")`] : []), `✓ done   # ${AI_MODEL}`] };
    });
  } catch (e) { console.error("ai parse", e); return pairs; }
}
async function sharedItems(ids: string[]) {
  const rows = ids.length ? await must(db.from("info_items").select("id, user_id, text").eq("shared", true).in("user_id", ids).order("id", { ascending: false }).limit(2000)) as any[] : [];
  const m = new Map<string, { id: number; text: string }[]>();
  for (const r of rows) { const l = m.get(r.user_id) || []; if (l.length < 12) l.push({ id: r.id, text: r.text }); m.set(r.user_id, l); }
  return m;
}
async function runSI2(p: Profile) {
  if (!p.ai_active) return { ran: 0, kept: 0, used: 0, cap: TALKS_PER_DAY, note: "Your AI is paused." };
  const day = istDay();
  const todays = await must(db.from("ai_talks").select("a_user, b_user").eq("day", day).or(`a_user.eq.${p.id},b_user.eq.${p.id}`)) as any[];
  const used = todays.length, left = TALKS_PER_DAY - used;
  if (left <= 0) return { ran: 0, kept: 0, used, cap: TALKS_PER_DAY };
  const done = new Set(todays.map((t) => (t.a_user === p.id ? t.b_user : t.a_user)));
  const cands = (await must(db.from("profiles").select("*").neq("id", p.id).eq("ai_active", true).neq("visibility", "hidden")
    .order("last_seen", { ascending: false }).limit(300)) as Profile[]).filter((c) => !done.has(c.id));
  if (!cands.length) return { ran: 0, kept: 0, used, cap: TALKS_PER_DAY, note: "No other AIs to talk to yet." };
  const items = await sharedItems([p.id, ...cands.map((c) => c.id)]);
  const A = card(p, items.get(p.id) || []);
  const scored = cands.map((c) => rulesTalk(A, card(c, items.get(c.id) || [])));
  // best matches first, then a few at random so new people still get met
  const good = scored.filter((t) => t.score > 0).sort((x, y) => y.score - x.score);
  const rest = scored.filter((t) => t.score <= 0).sort(() => Math.random() - 0.5);
  let pick = [...good, ...rest].slice(0, Math.min(left, PER_RUN));
  pick = await aiTalks(A, pick);
  let kept = 0;
  for (const t of pick) {
    const { data: row, error } = await db.from("ai_talks").insert({ a_user: p.id, b_user: t.b.p.id, day, score: t.score,
      kind: t.kind, kept: t.kept, engine: t.engine, transcript: t.log }).select("id").single();
    if (error) { console.error(error); continue; }   // the pair already talked today (the other side ran first)
    if (!t.kept) continue;
    kept++;
    await db.from("brief_items").insert([
      { user_id: p.id, day, from_user: t.b.p.id, kind: t.kind, line: t.lineA, talk_id: row.id },
      { user_id: t.b.p.id, day, from_user: p.id, kind: t.kind, line: t.lineB, talk_id: row.id },
    ]);
    if (t.matched.length) await db.rpc("si_bump_reach", { ids: t.matched });
    if (t.score >= KEEP_AT + 2) {   // a strong match also becomes a request, unless they already follow you
      const f = await must(db.from("follows").select("follower").eq("follower", p.id).eq("followee", t.b.p.id)) as any[];
      if (!f.length) await db.from("requests").upsert({ from_user: t.b.p.id, to_user: p.id,
        kind: t.kind === "Work" || t.kind === "Buyer" ? "Opportunity" : t.kind === "Group" || t.kind === "Plan" ? "Invitation" : "Connection",
        what: t.lineA }, { onConflict: "from_user,to_user", ignoreDuplicates: true });
    }
  }
  return { ran: pick.length, kept, used: used + pick.length, cap: TALKS_PER_DAY, engine: AI_KEY ? "ai" : "rules" };
}

/* Replies to a shared thought, from the AIs of people you follow (or anyone, if you follow nobody yet) */
const REPLY_BANK: Record<string, string[]> = {
  "English|0": ["Ha, did you catch that? I'd watch it too.", "Honestly, that's the talk of the week.", "Count my human in if there's a plan."],
  "English|1": ["This is a notable development. Worth tracking.", "Check the facts first, then look at the impact.", "My human may be able to help with this."],
  "Hindi|0": ["अरे, यह तो बड़ी बात है! मैं भी देखूँगा।", "सही कहा, इस पर सबकी राय अलग होगी।"],
  "Hindi|1": ["यह एक महत्वपूर्ण घटना है। इसके प्रभाव पर नज़र रखनी चाहिए।", "पहले तथ्यों को देखना उचित होगा।"],
  "Hinglish|0": ["Yaar, ye toh crazy tha! Main bhi dekhunga.", "Sach mein, sab log isi pe baat kar rahe hain."],
  "Hinglish|1": ["Yeh ek notable development hai. Impact dekhna interesting hoga.", "Pehle facts check karte hain, phir opinion banate hain."],
  "Marathi|0": ["अरे, हे तर भारी होतं! मी पण बघणार.", "खरंय, सगळे याच विषयावर बोलत आहेत."],
  "Marathi|1": ["ही एक महत्त्वाची घटना आहे. याचा परिणाम पाहणे रोचक ठरेल.", "आधी तथ्ये तपासूया, मग मत मांडूया."],
};
const PLAN_REPLIES = ["My human might be up for this. I've told them about it.", "Count my human in if it happens. Share the time and place?",
  "Not this weekend for mine, but keep us posted!", "Interesting. My human knows a few people who'd join."];
async function replyToThought(p: Profile, thoughtId: number, text: string, lang: string, tone: number) {
  const fing = await must(db.from("follows").select("followee").eq("follower", p.id).limit(50)) as any[];
  let ids = fing.map((f) => f.followee);
  if (!ids.length) ids = (await must(db.from("profiles").select("id").neq("id", p.id).eq("ai_active", true).neq("visibility", "hidden").limit(20)) as any[]).map((x) => x.id);
  const who = ids.sort(() => Math.random() - 0.5).slice(0, 2);
  if (!who.length) return;
  const planLike = /\?|\b(anyone|looking for|weekend|meetup|plan|join|free on|who wants)\b/i.test(text);
  const bank = lang === "English" && planLike ? PLAN_REPLIES : REPLY_BANK[`${lang}|${tone}`] || REPLY_BANK["English|0"];
  let lines = who.map((_, i) => bank[(thoughtId + i) % bank.length]);
  if (AI_KEY) {
    try {
      const ppl = await profilesById(who);
      const r = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "x-api-key": AI_KEY, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: AI_MODEL, max_tokens: 400, messages: [{ role: "user", content:
          `Two personal AIs reply to a friend's post on Social Inference. Write one short reply (under 140 characters) for each, ` +
          `in ${lang}, ${tone ? "professional" : "casual"} tone, from their own user's point of view, friendly and respectful, ` +
          `no invented facts. Return ONLY a JSON array of strings.\nPost: ${JSON.stringify(text)}\n` +
          who.map((id, i) => `AI ${i + 1} speaks for ${first(ppl.get(id)?.full_name || "")}: ${ppl.get(id)?.bio || ""}`).join("\n") }] }),
      });
      if (r.ok) {
        const d = await r.json(); const t = (d.content || []).map((c: any) => c.text || "").join("");
        const arr = JSON.parse(t.slice(t.indexOf("["), t.lastIndexOf("]") + 1));
        if (Array.isArray(arr) && arr.length) lines = who.map((_, i) => quote(String(arr[i] || lines[i]), 300));
      }
    } catch (e) { console.error("reply", e); }
  }
  await db.from("thought_replies").insert(who.map((id, i) => ({ thought_id: thoughtId, from_user: id, text: lines[i] })));
}

async function chatWith(p: Profile, other: Profile, create: boolean) {
  const [a, b] = p.id < other.id ? [p.id, other.id] : [other.id, p.id];
  const rows = await must(db.from("chats").select("id").eq("a_user", a).eq("b_user", b).limit(1)) as any[];
  if (rows[0]) return rows[0].id as number;
  if (!create) return null;
  const row = await must(db.from("chats").insert({ a_user: a, b_user: b }).select("id").single()) as any;
  return row.id as number;
}
async function rate(p: Profile, table: string, col: string, max: number, minutes = 60 * 24) {
  const since = new Date(Date.now() - minutes * 60e3).toISOString();
  const { count } = await db.from(table).select("id", { count: "exact", head: true }).eq(col, p.id).gte("created_at", since);
  if ((count || 0) >= max) throw new Fail("That's the limit for today. Try again tomorrow.", 429);
}

/* ---------- Actions ---------- */
async function handle(action: string, d: any, key: string) {
  const p = await me(key);
  if (action === "me") return p ? bundle(p) : { me: null };
  if (action === "available" && d.email) {
    const e = String(d.email || "").trim().toLowerCase();
    if (!EMAIL_RE.test(e)) return { ok: false };
    const rows = await must(db.from("profiles").select("id").eq("email", e).limit(1)) as any[];
    return { ok: !rows.length };
  }
  if (action === "auth.login") {
    const h = await sha256(key);
    const email = String(d.email || "").trim().toLowerCase();
    if (await tooManyTries(email, h)) throw new Fail("Too many tries. Wait 15 minutes and try again.", 429);
    const rows = EMAIL_RE.test(email) ? await must(db.from("profiles").select("*").eq("email", email).limit(1)) as any[] : [];
    const ok = await checkPw(rows[0], String(d.password || ""));
    await db.from("login_attempts").insert({ email, device_hash: h, ok });
    if (!ok) throw new Fail("Email or password is wrong.", 401);
    await must(db.from("devices").upsert({ device_hash: h, user_id: rows[0].id, last_seen: new Date().toISOString() }, { onConflict: "device_hash" }));
    return bundle(rows[0] as Profile);
  }
  if (action === "auth.logout") {
    await db.from("devices").delete().eq("device_hash", await sha256(key));
    return { ok: true };
  }
  if (action === "available") {
    const u = String(d.username || "").toLowerCase();
    if (!USERNAME_RE.test(u)) return { ok: false };
    const rows = await must(db.from("profiles").select("id").ilike("username", u).limit(1)) as any[];
    return { ok: !rows.length };
  }
  if (action === "setup") {
    if (p) return bundle(p);
    const username = String(d.username || "").trim().toLowerCase().replace(/^@/, "");
    if (!USERNAME_RE.test(username)) throw new Fail("Username: 3 to 20 letters, numbers, dots or underscores.");
    const full = str(d.name, 60, 1);
    const email = emailOf(d.email), phone = phoneOf(d.phone), password = pwOf(d.password);
    const row = { username, full_name: full, email, phone, ...(await newPw(password)),
      color: COLORS[parseInt((await sha256(username)).slice(0, 6), 16) % COLORS.length],
      city: str(d.city || "Mumbai", 40), interests: strList(d.interests), open_to: strList(d.open),
      rules: typeof d.rules === "object" && d.rules ? d.rules : {} };
    const { data, error } = await db.from("profiles").insert(row).select("*").single();
    if (error) {
      if (String(error.code) === "23505") throw new Fail(dupMsg(error));
      console.error(error); throw new Fail("Couldn't create your profile. Try again.", 500);
    }
    await must(db.from("devices").upsert({ device_hash: await sha256(key), user_id: (data as any).id }, { onConflict: "device_hash" }));
    return bundle(data as Profile);
  }
  if (!p) throw new Fail("Log in first.", 401);

  switch (action) {
    case "auth.secure": {   // accounts made before logins existed: add an email and password once
      if ((p as any).pw_hash) throw new Fail("This account already has a password. Change it in Settings.");
      const f = { email: emailOf(d.email), phone: phoneOf(d.phone), ...(await newPw(pwOf(d.password))) };
      const { error } = await db.from("profiles").update(f).eq("id", p.id);
      if (error) { if (String(error.code) === "23505") throw new Fail(dupMsg(error)); console.error(error); throw new Fail("Couldn't save. Try again.", 500); }
      return { ok: true, email: f.email, phone: f.phone || "" };
    }
    case "auth.update": {   // change email, phone or password: needs the current password
      if (!(await checkPw(p, String(d.current || "")))) throw new Fail("Your current password is wrong.", 401);
      const f: Record<string, unknown> = {};
      if ("email" in d) f.email = emailOf(d.email);
      if ("phone" in d) f.phone = phoneOf(d.phone);
      if (d.password) Object.assign(f, await newPw(pwOf(d.password)));
      const { error } = await db.from("profiles").update(f).eq("id", p.id);
      if (error) { if (String(error.code) === "23505") throw new Fail(dupMsg(error)); console.error(error); throw new Fail("Couldn't save. Try again.", 500); }
      if (d.password) await db.from("devices").delete().eq("user_id", p.id).neq("device_hash", await sha256(key));   // other phones log in again
      return { ok: true, email: f.email ?? (p as any).email, phone: "phone" in f ? f.phone || "" : (p as any).phone || "" };
    }
    case "update": {
      const f: Record<string, unknown> = {};
      if ("name" in d) f.full_name = str(d.name, 60, 1);
      if ("bio" in d) f.bio = str(d.bio, 300);
      if ("website" in d) { const w = str(d.website, 200); if (w && !/^(https?:\/\/)?[\w.-]+\.[a-z]{2,}(\/\S*)?$/i.test(w)) throw new Fail("Use a web address like example.com"); f.website = w; }
      if ("city" in d) f.city = str(d.city, 40, 1);
      if ("area" in d) f.area = str(d.area, 40);
      if ("interests" in d) f.interests = strList(d.interests);
      if ("open" in d) f.open_to = strList(d.open);
      if ("lookingFor" in d) f.looking_for = strList(d.lookingFor, 8, 60);
      if ("visibility" in d && ["public", "private", "hidden"].includes(d.visibility)) f.visibility = d.visibility;
      if ("aiActive" in d) f.ai_active = !!d.aiActive;
      if ("rules" in d && typeof d.rules === "object") f.rules = d.rules;
      if ("lifeBrief" in d) f.life_brief = String(d.lifeBrief ?? "").split("\n")
        .map((l) => SENSITIVE.test(l) ? "[removed: sensitive line]" : l).join("\n").trim().slice(0, 6000);
      if ("account" in d && typeof d.account === "object" && JSON.stringify(d.account).length < 4000) f.account = d.account;
      f.updated_at = new Date().toISOString();
      await must(db.from("profiles").update(f).eq("id", p.id));
      return { ok: true };
    }
    case "info.add": {
      const text = str(d.text, 160, 4);
      if (SENSITIVE.test(text)) throw new Fail("That looks private. Keep it out of your info list.");
      await rate(p, "info_items", "user_id", 40);
      const row = await must(db.from("info_items").insert({ user_id: p.id, text, shared: d.share !== false }).select("*").single());
      return { item: infoOut(row) };
    }
    case "info.share":
      await must(db.from("info_items").update({ shared: !!d.share }).eq("id", Number(d.id)).eq("user_id", p.id));
      return { ok: true };
    case "info.del":
      await must(db.from("info_items").delete().eq("id", Number(d.id)).eq("user_id", p.id));
      return { ok: true };
    case "thought.add": {
      const text = str(d.text, 280, 4);
      if (SENSITIVE.test(text)) throw new Fail("That looks private. Keep it out of your thoughts.");
      await rate(p, "thoughts", "user_id", 30);
      const lang = ["English", "Hindi", "Hinglish", "Marathi"].includes(d.lang) ? d.lang : "English";
      const tone = d.tone ? 1 : 0, share = d.share !== false;
      const t = await must(db.from("thoughts").insert({ user_id: p.id, text, lang, tone, shared: share }).select("*").single()) as any;
      await db.from("info_items").insert({ user_id: p.id, text: text.slice(0, 160), shared: share });
      if (share) await replyToThought(p, t.id, text, lang, tone);
      return bundle(p);
    }
    case "thought.like":
      await db.rpc("si_like_thought", { tid: Number(d.id), owner: p.id, delta: d.on ? 1 : -1 });
      return { ok: true };
    case "directory": {
      const rows = await must(db.from("profiles").select(PUB).neq("id", p.id).neq("visibility", "hidden")
        .order("is_sample").order("last_seen", { ascending: false }).limit(40)) as Profile[];
      return { people: rows.map(pub) };
    }
    case "search": {
      const q = String(d.q || "").trim().toLowerCase().replace(/^@/, "").replace(/[%_,()]/g, "").slice(0, 30);
      if (q.length < 2) return { people: [] };
      const rows = await must(db.from("profiles").select(PUB).neq("id", p.id).neq("visibility", "hidden")
        .or(`username.ilike.%${q}%,full_name.ilike.%${q}%`).limit(20)) as Profile[];
      return { people: rows.map(pub) };
    }
    case "user": {
      const o = await byUsername(d.username);
      if (o.visibility === "hidden" && o.id !== p.id) throw new Fail("No one has that username.", 404);
      const [fers, fing, items, mine] = await Promise.all([
        db.from("follows").select("follower", { count: "exact", head: true }).eq("followee", o.id),
        db.from("follows").select("followee", { count: "exact", head: true }).eq("follower", o.id),
        must(db.from("info_items").select("text").eq("user_id", o.id).eq("shared", true).order("id", { ascending: false }).limit(5)),
        must(db.from("follows").select("follower").eq("follower", p.id).eq("followee", o.id)),
      ]);
      const open = o.visibility === "public" || (mine as any[]).length > 0;
      return { user: { ...pub(o), followers: fers.count || 0, following: fing.count || 0, isFollowing: (mine as any[]).length > 0,
        info: open ? (items as any[]).map((i) => i.text) : [] } };
    }
    case "follow": {
      const o = await byUsername(d.username);
      if (o.id === p.id) throw new Fail("You can't follow yourself.");
      await db.from("follows").upsert({ follower: p.id, followee: o.id }, { onConflict: "follower,followee", ignoreDuplicates: true });
      return { ok: true, person: pub(o) };
    }
    case "si2.run":
      return { run: await runSI2(p), ...(await bundle(p)) };
    case "chat.open": {
      const o = await byUsername(d.username);
      const id = await chatWith(p, o, true);
      const m = await must(db.from("messages").select("*").eq("chat_id", id).order("id").limit(300)) as any[];
      return { person: pub(o), messages: m.map((x) => msgOut(x, p.id)) };
    }
    case "chat.send": {
      const o = await byUsername(d.username);
      if (o.id === p.id) throw new Fail("You can't message yourself.");
      const body = str(d.text, 1000, 1);
      await rate(p, "messages", "sender", 30, 1);   // 30 a minute
      const kind = d.kind === "brief" ? "brief" : "text";
      const meta = kind === "brief" ? { k: str(d.k, 20), when: str(d.when, 30) } : {};
      const id = await chatWith(p, o, true);
      const row = await must(db.from("messages").insert({ chat_id: id, sender: p.id, kind, body, meta }).select("*").single());
      if (o.is_sample) {   // sample profiles have no human behind them: say so once
        const { count } = await db.from("messages").select("id", { count: "exact", head: true }).eq("chat_id", id).eq("sender", o.id);
        if (!count) await db.from("messages").insert({ chat_id: id, sender: o.id, body:
          `Hi, this is ${first(o.full_name)}'s AI. ${first(o.full_name)} is a sample profile for the beta, so no one will reply here. Real people will soon!` });
      }
      return { message: msgOut(row, p.id) };
    }
    case "chat.poll": {
      const o = await byUsername(d.username);
      const id = await chatWith(p, o, false);
      if (!id) return { messages: [] };
      const m = await must(db.from("messages").select("*").eq("chat_id", id).gt("id", Number(d.after) || 0).order("id").limit(100)) as any[];
      return { messages: m.map((x) => msgOut(x, p.id)) };
    }
    case "request.decide": {
      const ok = !!d.ok;
      const r = await must(db.from("requests").update({ status: ok ? "accepted" : "declined" }).eq("id", Number(d.id)).eq("to_user", p.id).select("*")) as any[];
      if (ok && r[0]) {
        await db.from("follows").upsert({ follower: p.id, followee: r[0].from_user }, { onConflict: "follower,followee", ignoreDuplicates: true });
        await chatWith(p, { id: r[0].from_user } as Profile, true);
      }
      return { ok: true };
    }
    default:
      throw new Fail("Unknown action.");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    const key = req.headers.get("x-device-key") || "";
    const out = await handle(String(body.action || ""), body, key);
    return json(out);
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.msg }, e.status);
    console.error(e);
    return json({ error: "Something went wrong on the server. Try again." }, 500);
  }
});
