// Social Inference: the rest of the app (groups, market, jobs, dating, photos, invites, promotions, reports).
// Same contract as "si": POST { action, ... } with the device key in "x-device-key". Kept as a second
// function so each stays small. Tables have RLS on with no policies; only this service-role code reads them.
import { createClient } from "npm:@supabase/supabase-js@2";

const db = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "content-type, x-device-key, authorization, apikey, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status, headers: { ...CORS, "Content-Type": "application/json" } });
class Fail extends Error { constructor(public msg: string, public status = 400) { super(msg); } }
const SENSITIVE = /(password|passcode|card number|credit card|debit card|account number|aadhaar|aadhar|passport|pan card|ssn|diagnos\w*|medication|religion|caste|political|sexual|immigration|salary|debt)/i;
const MONEY_GOAL = 10, MONEY_RATE = 0.05;
const first = (n: string) => String(n || "").split(" ")[0];
function str(v: unknown, max: number, min = 0): string {
  const s = String(v ?? "").trim().replace(/\s+/g, " ");
  if (s.length < min) throw new Fail("Write a little more first.");
  return s.slice(0, max);
}
async function must<T>(p: PromiseLike<{ data: T; error: unknown }>): Promise<T> {
  const { data, error } = await p;
  if (error) { console.error(error); throw new Fail("Something went wrong on the server. Try again.", 500); }
  return data;
}
async function sha256(t: string) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("");
}
const istDay = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const PUB = "id, username, full_name, color, city, area, bio, website, interests, open_to, looking_for, visibility, is_sample, created_at, account, photo_url, verified";
type P = Record<string, any>;
const pub = (p: P) => ({ username: p.username, full: p.full_name, c: p.color, city: p.city, area: p.area, bio: p.bio,
  website: p.website, interests: p.interests, open: p.open_to, lookingFor: p.looking_for, visibility: p.visibility,
  sample: p.is_sample, joined: p.created_at, account: p.account, photo: p.photo_url, verified: p.verified });
async function me(key: string): Promise<P> {
  if (!/^[a-f0-9]{64}$/.test(key)) throw new Fail("Missing device key.", 401);
  const dev = await must(db.from("devices").select("user_id").eq("device_hash", await sha256(key)).limit(1)) as P[];
  if (!dev[0]) throw new Fail("Log in first.", 401);
  const rows = await must(db.from("profiles").select("*").eq("id", dev[0].user_id).limit(1)) as P[];
  if (!rows[0]) throw new Fail("Log in first.", 401);
  return rows[0];
}
async function byUsername(u: unknown): Promise<P> {
  const rows = await must(db.from("profiles").select(PUB).eq("username", String(u || "").trim().toLowerCase().replace(/^@/, "")).limit(1)) as P[];
  if (!rows[0]) throw new Fail("No one has that username.", 404);
  return rows[0];
}
async function peopleById(ids: string[]) {
  const u = [...new Set(ids.filter(Boolean))];
  return u.length ? new Map((await must(db.from("profiles").select(PUB).in("id", u)) as P[]).map((p) => [p.id, p])) : new Map<string, P>();
}
async function rate(table: string, col: string, id: string, max: number, minutes: number) {
  const { count } = await db.from(table).select("id", { count: "exact", head: true }).eq(col, id).gte("created_at", new Date(Date.now() - minutes * 60e3).toISOString());
  if ((count || 0) >= max) throw new Fail("Slow down a little and try again soon.", 429);
}
const STOP = new Set("the and for with you your are this that have has from into our their they who what when how can will about just like also very want wants need needs looking used good great near".split(" "));
const tokens = (t: string) => new Set(String(t).toLowerCase().split(/[^\p{L}\p{N}]+/u).filter((w) => w.length > 2 && !STOP.has(w)).map((w) => w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w));
const priceOf = (t: string) => { const m = String(t).replace(/,/g, "").match(/(\d+(?:\.\d+)?)\s*(k)?/i); return m ? Number(m[1]) * (m[2] ? 1000 : 1) : 0; };

/* ---------- Groups ---------- */
async function myGroups(p: P) {
  const mem = await must(db.from("group_members").select("group_id").eq("user_id", p.id)) as P[];
  const ids = mem.map((m) => m.group_id);
  if (!ids.length) return { groups: [], ids: [] as string[] };
  const [gs, all, last] = await Promise.all([
    must(db.from("groups").select("*").in("id", ids)) as Promise<P[]>,
    must(db.from("group_members").select("group_id, user_id").in("group_id", ids)) as Promise<P[]>,
    must(db.from("group_messages").select("id, group_id, sender, kind, body, created_at").in("group_id", ids).neq("kind", "ai").order("id", { ascending: false }).limit(200)) as Promise<P[]>,
  ]);
  const ppl = await peopleById([...all.map((m) => m.user_id), ...gs.map((g) => g.admin)]);
  const un = (id: string) => (id === p.id ? "me" : ppl.get(id)?.username || "");
  return {
    ids: [...ppl.keys()],
    groups: gs.map((g) => {
      const l = last.find((m) => m.group_id === g.id);
      return { id: String(g.id), name: g.name, topic: g.topic, admin: g.admin ? un(g.admin) : null, isCity: g.is_city,
        members: ["me", ...all.filter((m) => m.group_id === g.id && m.user_id !== p.id).map((m) => un(m.user_id)).filter(Boolean)],
        last: l ? { kind: l.kind, t: l.body, mine: l.sender === p.id } : null };
    }),
  };
}
async function isMember(gid: number, uid: string) {
  const r = await must(db.from("group_members").select("user_id").eq("group_id", gid).eq("user_id", uid)) as P[];
  return r.length > 0;
}
async function groupFeed(gid: number, meId: string, after = 0) {
  const m = await must(db.from("group_messages").select("*").eq("group_id", gid).gt("id", after).order("id", { ascending: false }).limit(120)) as P[];
  const ppl = await peopleById(m.map((x) => x.sender));
  return m.reverse().map((x) => ({ id: x.id, kind: x.kind, t: x.body, meta: x.meta, mine: x.sender === meId,
    u: x.sender === meId ? "me" : ppl.get(x.sender)?.username || "", at: x.created_at }));
}
/* The group's AI side: one new AI-to-AI exchange at a time, from members' shared info, a few a day */
async function groupScan(p: P, gid: number) {
  const day = istDay() + "T00:00:00+05:30";
  const { count } = await db.from("group_messages").select("id", { count: "exact", head: true }).eq("group_id", gid).eq("kind", "ai").gte("created_at", day);
  if ((count || 0) >= 12) return;
  const lastAi = await must(db.from("group_messages").select("created_at").eq("group_id", gid).eq("kind", "ai").order("id", { ascending: false }).limit(1)) as P[];
  if (lastAi[0] && Date.now() - new Date(lastAi[0].created_at).getTime() < 20e3) return;
  const mem = await must(db.from("group_members").select("user_id").eq("group_id", gid)) as P[];
  const ppl = await peopleById(mem.map((m) => m.user_id));
  const full = await must(db.from("profiles").select("id, ai_perms, ai_active").in("id", [...ppl.keys()])) as P[];
  // your AI speaks in groups only with "Join group conversations" on; sample AIs always talk
  const pool = full.filter((x) => x.ai_active && (ppl.get(x.id)?.is_sample || x.ai_perms?.groups)).map((x) => x.id);
  if (pool.length < 2) return;
  const a = pool[Math.floor(Math.random() * pool.length)], rest = pool.filter((x) => x !== a), b = rest[Math.floor(Math.random() * rest.length)];
  const items = await must(db.from("info_items").select("text").eq("user_id", a).eq("shared", true).limit(12)) as P[];
  const said = items.length ? items[Math.floor(Math.random() * items.length)].text : ppl.get(a)?.bio || "";
  if (!said) return;
  await db.from("group_messages").insert({ group_id: gid, sender: a, kind: "ai", body: said.slice(0, 300),
    meta: { to: ppl.get(b)?.username || "", keep: Math.random() < 0.6 } });
}

/* ---------- Money Maker: real Buy and Sell listings that fit each other ---------- */
async function moneyDeals() {
  const ls = await must(db.from("listings").select("id, user_id, kind, title, price, area").eq("active", true).order("id", { ascending: false }).limit(200)) as P[];
  const buys = ls.filter((l) => l.kind === "Buy"), sells = ls.filter((l) => l.kind === "Sell");
  const deals: P[] = [];
  for (const s of sells) for (const b of buys) {
    if (s.user_id === b.user_id) continue;
    const n = [...tokens(s.title)].filter((w) => tokens(b.title).has(w)).length;
    if (n >= 1) deals.push({ sell: s, buy: b, n });
  }
  deals.sort((x, y) => y.n - x.n);
  const top = deals.slice(0, 6);
  const ppl = await peopleById(top.flatMap((d) => [d.sell.user_id, d.buy.user_id]));
  return top.map((d) => ({ id: `${d.sell.id}-${d.buy.id}`, item: d.sell.title, price: priceOf(d.sell.price),
    seller: first(ppl.get(d.sell.user_id)?.full_name), buyer: first(ppl.get(d.buy.user_id)?.full_name),
    sellerU: ppl.get(d.sell.user_id)?.username, buyerU: ppl.get(d.buy.user_id)?.username, where: d.sell.area || d.buy.area }));
}

/* ---------- Everything else the app shows, in one call ---------- */
async function extras(p: P) {
  const [g, listings, jobs, apps, promos, invited, photos] = await Promise.all([
    myGroups(p),
    must(db.from("listings").select("*").eq("active", true).order("id", { ascending: false }).limit(60)) as Promise<P[]>,
    must(db.from("jobs").select("*").eq("active", true).order("id", { ascending: false }).limit(40)) as Promise<P[]>,
    must(db.from("applications").select("job_id, note").eq("user_id", p.id)) as Promise<P[]>,
    must(db.from("promotions").select("*").eq("active", true).order("sort")) as Promise<P[]>,
    db.from("profiles").select("id", { count: "exact", head: true }).eq("invited_by", p.id),
    must(db.from("profile_photos").select("*").eq("user_id", p.id).order("id", { ascending: false }).limit(12)) as Promise<P[]>,
  ]);
  const ppl = await peopleById([...g.ids, ...listings.map((l) => l.user_id)]);
  const now = Date.now();
  const invites = invited.count || 0;
  return {
    groups: g.groups,
    listings: listings.map((l) => ({ id: String(l.id), kind: l.kind, title: l.title, price: l.price, area: l.area,
      u: l.user_id === p.id ? p.username : ppl.get(l.user_id)?.username || "" })).filter((l) => l.u),
    jobs: jobs.map((j) => ({ id: String(j.id), co: j.company, role: j.role, tags: j.tags, pay: j.pay, mine: j.posted_by === p.id,
      applied: apps.find((a) => a.job_id === j.id)?.note || "" })),
    promos: promos.filter((x) => (!x.starts_at || new Date(x.starts_at).getTime() <= now) && (!x.ends_at || new Date(x.ends_at).getTime() > now))
      .map((x) => ({ id: x.id, tag: x.tag, name: x.name, line: x.line, vis: x.vis, c: x.color, cta: x.cta, url: x.url, ads: x.is_ad_slot })),
    invites, money: invites >= MONEY_GOAL, moneyGoal: MONEY_GOAL, moneyRate: MONEY_RATE,
    deals: invites >= MONEY_GOAL ? await moneyDeals() : [],
    me: { photo: p.photo_url, relationship: p.relationship, dating: p.dating, dating18: !!p.dating_18_at, verified: p.verified, aiPerms: p.ai_perms || {} },
    photos: photos.map((x) => ({ id: x.id, src: x.url, share: x.shared })),
    people: [...ppl.values()].filter((x) => x.id !== p.id).map(pub),
  };
}

async function upload(p: P, dataUrl: string, folder: string) {
  const m = /^data:(image\/(jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(dataUrl || ""));
  if (!m) throw new Fail("Use a JPG, PNG or WebP photo.");
  const bytes = Uint8Array.from(atob(m[3]), (c) => c.charCodeAt(0));
  if (bytes.length > 2 * 1024 * 1024) throw new Fail("That photo is too large. Pick one under 2 MB.");
  const path = `${p.id}/${folder}-${Date.now()}.${m[2] === "jpeg" ? "jpg" : m[2]}`;
  const { error } = await db.storage.from("photos").upload(path, bytes, { contentType: m[1], upsert: false });
  if (error) { console.error(error); throw new Fail("Couldn't save the photo. Try again.", 500); }
  return { path, url: db.storage.from("photos").getPublicUrl(path).data.publicUrl };
}

async function handle(action: string, d: P, key: string) {
  const p = await me(key);
  switch (action) {
    case "extras": return extras(p);

    /* --- groups --- */
    case "group.open": {
      const gid = Number(d.id);
      if (!(await isMember(gid, p.id))) throw new Fail("You're not in this group.", 403);
      await groupScan(p, gid);
      return { messages: await groupFeed(gid, p.id) };
    }
    case "group.poll": {
      const gid = Number(d.id);
      if (!(await isMember(gid, p.id))) throw new Fail("You're not in this group.", 403);
      if (d.scan) await groupScan(p, gid);
      return { messages: await groupFeed(gid, p.id, Number(d.after) || 0) };
    }
    case "group.send": {
      const gid = Number(d.id);
      if (!(await isMember(gid, p.id))) throw new Fail("You're not in this group.", 403);
      const body = str(d.text, 1000, 1);
      await rate("group_messages", "sender", p.id, 30, 1);
      const row = await must(db.from("group_messages").insert({ group_id: gid, sender: p.id, kind: "human", body }).select("id").single()) as P;
      return { id: row.id };
    }
    case "group.create": {
      const name = str(d.name, 40, 1);
      const { count } = await db.from("groups").select("id", { count: "exact", head: true }).eq("admin", p.id);
      if ((count || 0) >= 20) throw new Fail("You can run up to 20 groups.");
      const g = await must(db.from("groups").insert({ name, topic: str(d.topic || "Networking", 30), admin: p.id }).select("id").single()) as P;
      await db.from("group_members").insert({ group_id: g.id, user_id: p.id });
      await db.from("group_messages").insert({ group_id: g.id, kind: "sys", body: `${first(p.full_name)} created ${name}.` });
      return { id: String(g.id), ...(await myGroups(p)) };
    }
    case "group.add": case "group.remove": {
      const gid = Number(d.id);
      const g = (await must(db.from("groups").select("*").eq("id", gid)) as P[])[0];
      if (!g || g.admin !== p.id) throw new Fail("Only the group's admin can do that.", 403);
      const o = await byUsername(d.username);
      if (action === "group.add") {
        await db.from("group_members").upsert({ group_id: gid, user_id: o.id }, { onConflict: "group_id,user_id", ignoreDuplicates: true });
        await db.from("group_messages").insert({ group_id: gid, kind: "sys", body: `${o.full_name} joined, with their AI.` });
      } else {
        if (o.id === p.id) throw new Fail("Leave the group instead.");
        await db.from("group_members").delete().eq("group_id", gid).eq("user_id", o.id);
        await db.from("group_messages").insert({ group_id: gid, kind: "sys", body: `${o.full_name} was removed. ${first(o.full_name)}'s AI left too.` });
      }
      return myGroups(p);
    }
    case "group.leave": {
      const gid = Number(d.id);
      await db.from("group_members").delete().eq("group_id", gid).eq("user_id", p.id);
      await db.from("group_messages").insert({ group_id: gid, kind: "sys", body: `${p.full_name} left, with their AI.` });
      const g = (await must(db.from("groups").select("admin").eq("id", gid)) as P[])[0];
      if (g && g.admin === p.id) {   // hand the group to the longest-standing member
        const next = await must(db.from("group_members").select("user_id").eq("group_id", gid).order("joined_at").limit(1)) as P[];
        await db.from("groups").update({ admin: next[0]?.user_id || null }).eq("id", gid);
      }
      return myGroups(p);
    }
    case "group.delete": {
      const gid = Number(d.id);
      const g = (await must(db.from("groups").select("*").eq("id", gid)) as P[])[0];
      if (!g || g.admin !== p.id) throw new Fail("Only the group's admin can delete it.", 403);
      if (g.is_city) throw new Fail("City groups can't be deleted.");
      await must(db.from("groups").delete().eq("id", gid));
      return myGroups(p);
    }

    /* --- market --- */
    case "listing.add": {
      const kind = d.kind === "Buy" ? "Buy" : "Sell";
      const title = str(d.title, 100, 3), price = str(d.price, 40, 1), area = str(d.area || p.area || p.city, 40);
      if (SENSITIVE.test(title)) throw new Fail("That looks private. Leave it out of the listing.");
      await rate("listings", "user_id", p.id, 10, 60 * 24);
      const row = await must(db.from("listings").insert({ user_id: p.id, kind, title, price, area }).select("id").single()) as P;
      return { id: String(row.id) };
    }
    case "listing.remove":
      await must(db.from("listings").update({ active: false }).eq("id", Number(d.id)).eq("user_id", p.id));
      return { ok: true };

    /* --- jobs --- */
    case "job.apply": {
      const job = (await must(db.from("jobs").select("*").eq("id", Number(d.id))) as P[])[0];
      if (!job) throw new Fail("That job is gone.", 404);
      const shared = await must(db.from("info_items").select("id", { count: "exact" }).eq("user_id", p.id).eq("shared", true)) as P[];
      const note = `Sent with your profile and ${shared.length} shared info item${shared.length === 1 ? "" : "s"}.`;
      const { error } = await db.from("applications").insert({ job_id: job.id, user_id: p.id, note });
      if (error && String(error.code) !== "23505") { console.error(error); throw new Fail("Couldn't apply. Try again.", 500); }
      if (job.posted_by && job.posted_by !== p.id)
        await db.from("requests").upsert({ from_user: p.id, to_user: job.posted_by, kind: "Opportunity",
          what: `${first(p.full_name)}'s AI applied for ${job.role}.` }, { onConflict: "from_user,to_user", ignoreDuplicates: true });
      return { note };
    }
    case "job.post": {
      const co = String(p.account?.company?.name || "").trim();
      if (p.account?.type !== "business" || !co) throw new Fail("Set up a business account with a company name first.");
      const role = str(d.role, 80, 2);
      const tags = Array.isArray(d.tags) ? d.tags.map((t: unknown) => str(t, 20)).filter(Boolean).slice(0, 5) : [];
      await rate("jobs", "posted_by", p.id, 10, 60 * 24);
      const row = await must(db.from("jobs").insert({ posted_by: p.id, company: co.slice(0, 60), role, tags, pay: str(d.pay, 40) }).select("id").single()) as P;
      return { id: String(row.id) };
    }

    /* --- dating: adults only, opt-in --- */
    case "dating.set": {
      if (d.on && !d.confirm18 && !p.dating_18_at) throw new Fail("Confirm that you are 18 or older first.");
      if (d.on && p.account?.type === "business") throw new Fail("Dating isn't available on business accounts.");
      await must(db.from("profiles").update({ dating: !!d.on, ...(d.on && !p.dating_18_at ? { dating_18_at: new Date().toISOString() } : {}) }).eq("id", p.id));
      return { ok: true };
    }
    case "dating.next": {
      if (!p.dating) return { people: [] };
      const acted = await must(db.from("dating_actions").select("to_user").eq("from_user", p.id)) as P[];
      const skip = new Set([p.id, ...acted.map((a) => a.to_user)]);
      const rows = (await must(db.from("profiles").select(PUB + ", dating, dating_18_at").eq("dating", true).not("dating_18_at", "is", null)
        .neq("visibility", "hidden").limit(60)) as P[]).filter((x) => !skip.has(x.id)).slice(0, 15);
      return { people: rows.map((x) => {
        const shared = (x.interests || []).filter((i: string) => (p.interests || []).includes(i));
        return { ...pub(x), ai: shared.length ? `Your AIs noticed you both like ${shared.slice(0, 2).join(" and ").toLowerCase()}.` : "Your AI rates this as a maybe." };
      }) };
    }
    case "dating.act": {
      if (!p.dating) throw new Fail("Turn on dating in Settings first.");
      const o = await byUsername(d.username);
      const act = ["like", "pass", "report"].includes(d.act) ? d.act : "pass";
      await db.from("dating_actions").upsert({ from_user: p.id, to_user: o.id, action: act }, { onConflict: "from_user,to_user" });
      if (act === "report") await db.from("reports").insert({ from_user: p.id, about_user: o.id, context: "dating", reason: str(d.reason, 500) });
      if (act !== "like") return { match: false };
      if (!p.verified || !o.verified) return { match: false, needsVerify: true };
      const back = await must(db.from("dating_actions").select("action").eq("from_user", o.id).eq("to_user", p.id)) as P[];
      return { match: back[0]?.action === "like" };
    }
    case "dating.plan": {
      const o = await byUsername(d.username);
      if (!p.verified || !o.verified) throw new Fail("Both of you need to be verified before meeting.");
      await db.from("requests").upsert({ from_user: p.id, to_user: o.id, kind: "Invitation",
        what: `Meetup: ${str(d.spot, 40)}, ${str(d.when, 40)}. Suggested by both your AIs.`, status: "pending" }, { onConflict: "from_user,to_user" });
      return { ok: true };
    }

    /* --- photos --- */
    case "photo.avatar": {
      if (!d.dataUrl) { await must(db.from("profiles").update({ photo_url: "" }).eq("id", p.id)); return { url: "" }; }
      await rate("profile_photos", "user_id", p.id, 30, 60 * 24);
      const up = await upload(p, d.dataUrl, "avatar");
      await must(db.from("profiles").update({ photo_url: up.url }).eq("id", p.id));
      return { url: up.url };
    }
    case "photo.add": {
      await rate("profile_photos", "user_id", p.id, 30, 60 * 24);
      const up = await upload(p, d.dataUrl, "photo");
      const row = await must(db.from("profile_photos").insert({ user_id: p.id, path: up.path, url: up.url }).select("*").single()) as P;
      return { photo: { id: row.id, src: row.url, share: row.shared } };
    }
    case "photo.share":
      await must(db.from("profile_photos").update({ shared: !!d.share }).eq("id", Number(d.id)).eq("user_id", p.id));
      return { ok: true };

    /* --- settings the main API doesn't cover --- */
    case "settings": {
      const f: P = {};
      if ("relationship" in d && ["", "Prefer not to say", "Single", "In a relationship", "Married"].includes(d.relationship)) f.relationship = d.relationship;
      if ("aiPerms" in d && typeof d.aiPerms === "object") f.ai_perms = { groups: !!d.aiPerms.groups, move: !!d.aiPerms.move };
      if (Object.keys(f).length) await must(db.from("profiles").update(f).eq("id", p.id));
      return { ok: true };
    }

    /* --- invites and Money Maker --- */
    case "invite.claim": {   // a new account says who invited it (only in its first hour, only once)
      if (p.invited_by || Date.now() - new Date(p.created_at).getTime() > 3600e3) return { ok: false };
      const o = await byUsername(d.ref).catch(() => null);
      if (!o || o.id === p.id) return { ok: false };
      await db.from("profiles").update({ invited_by: o.id }).eq("id", p.id);
      await db.from("follows").upsert([{ follower: p.id, followee: o.id }, { follower: o.id, followee: p.id }], { onConflict: "follower,followee", ignoreDuplicates: true });
      return { ok: true, person: pub(o) };
    }
    case "money.intro": {
      const { count } = await db.from("profiles").select("id", { count: "exact", head: true }).eq("invited_by", p.id);
      if ((count || 0) < MONEY_GOAL) throw new Fail(`Invite ${MONEY_GOAL} friends to unlock Money Maker.`);
      const [sid, bid] = String(d.id || "").split("-").map(Number);
      const ls = await must(db.from("listings").select("*").in("id", [sid, bid])) as P[];
      const s = ls.find((l) => l.id === sid && l.kind === "Sell"), b = ls.find((l) => l.id === bid && l.kind === "Buy");
      if (!s || !b) throw new Fail("That deal is gone.");
      const ppl = await peopleById([s.user_id, b.user_id]);
      const sn = first(ppl.get(s.user_id)?.full_name), bn = first(ppl.get(b.user_id)?.full_name);
      for (const [to, what] of [[s.user_id, `Money Maker: ${bn} is looking for "${b.title}". Your listing "${s.title}" fits.`],
                                [b.user_id, `Money Maker: ${sn} is selling "${s.title}" (${s.price}). It fits what you want.`]])
        if (to !== p.id) await db.from("requests").upsert({ from_user: p.id, to_user: to, kind: "Opportunity", what, status: "pending" }, { onConflict: "from_user,to_user" });
      return { ok: true };
    }

    /* --- promotions, ads, reports --- */
    case "promo.click":
      await db.from("promo_clicks").insert({ promo_id: Number(d.id), user_id: p.id });
      return { ok: true };
    case "ad.lead":
      await rate("ad_leads", "user_id", p.id, 5, 60 * 24);
      await must(db.from("ad_leads").insert({ user_id: p.id, business: str(d.business || p.account?.company?.name || "", 60), source: str(d.source || "home", 20) }));
      return { ok: true };
    case "report": {
      const o = await byUsername(d.username);
      await rate("reports", "from_user", p.id, 20, 60 * 24);
      await must(db.from("reports").insert({ from_user: p.id, about_user: o.id, context: str(d.context || "profile", 40), reason: str(d.reason, 500) }));
      return { ok: true };
    }
    default: throw new Fail("Unknown action.");
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Use POST." }, 405);
  try {
    const body = await req.json().catch(() => ({}));
    return json(await handle(String(body.action || ""), body, req.headers.get("x-device-key") || ""));
  } catch (e) {
    if (e instanceof Fail) return json({ error: e.msg }, e.status);
    console.error(e);
    return json({ error: "Something went wrong on the server. Try again." }, 500);
  }
});
