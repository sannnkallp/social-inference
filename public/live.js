/* Social Inference: live mode.
   Loaded after app.js. When window.SI_CONFIG.api is set (see index.html), the app stops using demo data and
   talks to the real backend: the "si" Supabase Edge Function. There is no login page yet: each phone gets a
   random device key (kept in localStorage); the server stores only its hash. Lose the key, lose the account,
   until a login page links accounts.
   What is live: profile, onboarding, info list, thoughts and AI replies, search, follow, SI2 runs (AI-to-AI
   talks, 10 a day) and the daily brief with history, requests, and chats with people.
   Still demo for now: groups, listings, jobs, dating, Money Maker and promotions. */
(function () {
  "use strict";
  if (!window.SI_LIVE) return;
  const API = window.SI_CONFIG.api;
  const KEY_NAME = "si_device_key";
  const live = { briefs: [], talksPerDay: {}, today: "", engine: "rules", cap: 10, ready: false, hasProfile: false, polling: 0, liked: new Set() };
  window.SI_STATE = live;

  /* ---------- API ---------- */
  function deviceKey() {
    let k = "";
    try { k = localStorage.getItem(KEY_NAME) || ""; } catch (e) { /* private mode */ }
    if (!/^[a-f0-9]{64}$/.test(k)) {
      const a = new Uint8Array(32); crypto.getRandomValues(a);
      k = Array.from(a, x => x.toString(16).padStart(2, "0")).join("");
      try { localStorage.setItem(KEY_NAME, k); } catch (e) { /* the account lasts this session only */ }
    }
    return k;
  }
  async function api(action, data) {
    let r;
    try {
      r = await fetch(API, { method: "POST", headers: { "content-type": "application/json", "x-device-key": deviceKey(),
        apikey: window.SI_CONFIG.key || "" }, body: JSON.stringify(Object.assign({ action }, data || {})) });
    } catch (e) { throw new Error("Can't reach Social Inference. Check your internet."); }
    let j = {};
    try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) throw new Error(j.error || "Something went wrong. Try again.");
    return j;
  }
  window.siApi = api;
  const fail = e => toast(e && e.message ? e.message : "Something went wrong. Try again.");

  /* ---------- Turning server data into the shapes the screens already use ---------- */
  const firstOf = full => String(full || "").split(" ")[0] || full;
  function joinedLabel(iso) {
    const d = iso ? new Date(iso) : null;
    return d && !isNaN(d) ? d.toLocaleDateString("en-IN", { month: "short", year: "numeric" }) : "";
  }
  function ago(iso) {
    const s = Math.max(0, (Date.now() - new Date(iso)) / 1000);
    if (s < 60) return "just now";
    if (s < 3600) return Math.floor(s / 60) + " min ago";
    if (s < 86400) return Math.floor(s / 3600) + " hours ago";
    return Math.floor(s / 86400) + " days ago";
  }
  function addPerson(p) {
    if (!p || !p.username) return;
    const u = p.username;
    people[u] = { n: firstOf(p.full), full: p.full, c: p.c };
    const where = p.area || p.city || "";
    const about = p.bio ? p.bio.split(/[.!]/)[0].slice(0, 40) : (p.interests || []).slice(0, 2).join(", ");
    const d = { u, full: p.full, c: p.c, note: [p.sample ? "Sample" : "", about, where].filter(Boolean).join(" · "), sample: !!p.sample };
    const i = DIRECTORY.findIndex(x => x.u === u);
    if (i >= 0) DIRECTORY[i] = d; else DIRECTORY.push(d);
    const x = PROFILE_EXTRA[u] || { followers: 0, following: 0 };
    PROFILE_EXTRA[u] = Object.assign(x, { bio: p.bio || "", city: where, interests: p.interests || [],
      lookingFor: p.lookingFor || [], website: p.website || "", joined: joinedLabel(p.joined), sample: !!p.sample });
  }
  const bubble = u => m => m.kind === "brief" ? { m: "brief", k: (m.meta && m.meta.k) || "Brief", t: m.t, when: (m.meta && m.meta.when) || "", id: m.id }
    : m.mine ? { m: "me", t: m.t, id: m.id } : { m: "them", n: people[u] ? people[u].n : u, t: m.t, id: m.id };
  const statusOf = t => !t ? "Chat open" : t.kept ? `${t.kind} · kept` : "Talked, nothing kept";
  function applyBundle(b) {
    if (!b || !b.me) return;
    live.hasProfile = true;
    const m = b.me;
    (b.people || []).forEach(addPerson);
    Object.assign(user, { name: m.full, username: m.username, city: m.city || "Mumbai", cityPicked: true,
      interests: m.interests || [], open: m.open || [], bio: m.bio || "", website: m.website || "",
      visibility: m.visibility || "private", botActive: m.aiActive !== false, joined: joinedLabel(m.joined),
      lifeBrief: m.lifeBrief || user.lifeBrief || "", email: m.email || "", phone: m.phone || "", secured: !!m.secured });
    if (m.rules && typeof m.rules === "object") Object.assign(user.rules, m.rules);
    if (m.account && m.account.type) user.account = Object.assign(blankAccount(), m.account);
    user.info = (b.info || []).map(i => ({ id: i.id, text: i.text, share: i.share, reach: i.reach, added: new Date(i.added) }));
    user.following = b.following || [];
    user.followers = b.followers || [];
    thoughts.length = 0;
    (b.thoughts || []).forEach(t => thoughts.push({ id: t.id, text: t.text, lang: t.lang, tone: t.tone, t: ago(t.at),
      likes: t.likes, liked: live.liked.has(t.id), share: t.share,
      replies: (t.replies || []).filter(r => r.u && people[r.u]).map(r => ({ n: people[r.u].n + "'s AI", who: r.u, t: r.t })) }));
    requests.length = 0;
    (b.requests || []).forEach(r => { if (people[r.u]) requests.push({ id: r.id, p: r.u, tag: r.tag, what: r.what }); });
    const keepOpen = ui.chatOpenId;
    Object.keys(chats).forEach(k => delete chats[k]);
    const talks = b.talks || {};
    (b.chats || []).forEach(c => { if (!c.u || !people[c.u]) return;
      chats[c.u] = { status: statusOf(talks[c.u]), ai: [], human: c.messages.map(bubble(c.u)), log: talks[c.u] ? talks[c.u].log : null }; });
    Object.keys(talks).forEach(u => { if (!people[u]) return;
      if (!chats[u]) chats[u] = { status: statusOf(talks[u]), ai: [], human: [], log: talks[u].log }; });
    if (keepOpen && !chats[keepOpen]) ui.chatOpenId = null;
    live.briefs = b.briefs || [];
    live.talksPerDay = b.talksPerDay || {};
    live.today = b.today || "";
    live.engine = b.engine || "rules";
    live.cap = b.cap || 10;
    briefExtra.length = 0;
  }

  /* ---------- Brief: built from the server's brief items ---------- */
  function dayKey(d) {
    const base = live.today ? new Date(live.today + "T12:00:00Z") : new Date(Date.now() + 5.5 * 3600e3);
    return new Date(base.getTime() - d * 864e5).toISOString().slice(0, 10);
  }
  briefDays = function () {
    const today = new Date(); today.setHours(8, 0, 0, 0);
    return Array.from({ length: 14 }, (_, d) => {
      const date = new Date(today); date.setDate(today.getDate() - d);
      const k = dayKey(d);
      const items = live.briefs.filter(b => b.day === k && (b.u === "me" || dirUser(b.u))).map(b => ({ u: b.u, k: b.k, t: b.t, id: b.id }));
      return { date, talks: live.talksPerDay[k] || 0, items: d === 0 ? [...briefExtra, ...items] : items };
    });
  };

  /* ---------- SI2: runs when the app opens (the server caps it at 10 talks a day) ---------- */
  async function runSI2(quiet) {
    try {
      const r = await api("si2.run");
      applyBundle(r);
      refresh();
      const run = r.run || {};
      if (!quiet && run.ran) toast(`Your AI had ${run.ran} new AI talk${run.ran === 1 ? "" : "s"}${run.kept ? ` and kept ${run.kept}` : ""}.`);
      if (run.ran) logAi(`SI2 ran ${run.ran} AI talk${run.ran === 1 ? "" : "s"} (${run.used} of ${run.cap} today).`);
    } catch (e) { if (!quiet) fail(e); }
  }
  window.siRunSI2 = runSI2;
  async function loadDirectory() {
    try { const r = await api("directory"); (r.people || []).forEach(addPerson); liveGroups(); refresh(); } catch (e) { /* Suggested stays as it is */ }
  }
  /* Re-draw whatever is on screen after new data arrives */
  function refresh() {
    if ($("app").classList.contains("hidden")) return;
    const open = FULL.find(id => !$(id).classList.contains("hidden"));
    if (!open) {
      if (!document.activeElement || document.activeElement.id !== "homeThought") renderHome();
      const tab = document.querySelector(".tabs button.on");
      const typing = document.activeElement && document.activeElement.id === "userSearch";
      if (tab && !typing) sheetTab(tab.dataset.t);
    }
    if (open === "fullChats" && !ui.chatOpenId) renderChats();
    if (open === "fullBrief") renderBriefList();
    if (open === "fullThoughts") renderThoughts();
    if (open === "fullAI") renderAI();
    updateBell();
  }

  /* ---------- Accounts: sign up and log in with email and password (phone optional) ---------- */
  const EMAIL_OK = e => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e);
  const PHONE_OK = t => !t || /^\+?[0-9]{8,15}$/.test(t);
  const cleanPhone = v => String(v || "").replace(/[\s()-]/g, "");
  let pending = null;   // sign-up details kept only until the profile is created, never in localStorage
  function liveAuthScreens() {
    const note = document.querySelector("#login .login-note"); if (note) note.remove();
    const pass = $("su_pass");
    if (pass && !$("su_phone")) {
      const ph = document.createElement("input");
      ph.className = "field"; ph.id = "su_phone"; ph.type = "tel"; ph.placeholder = "Phone number (optional)"; ph.autocomplete = "tel";
      pass.parentNode.insertBefore(ph, pass);
      pass.placeholder = "Password (8+ characters)"; pass.autocomplete = "new-password";
      $("su_email").autocomplete = "email"; $("su_name").autocomplete = "given-name";
      $("su_user").setAttribute("autocapitalize", "off");
    }
    const skip = document.querySelector("#introRoot .intro-skip");
    if (skip) skip.textContent = live.hasProfile ? "Skip to the app" : "I already have an account";
  }
  function showAuth(which) {
    hideIntro();
    liveAuthScreens();
    show(which);
    const f = which === "login" ? $("li_email") : $("su_name");
    if (f && !f.value) f.focus();
  }
  ACT.signup = async () => {
    const name = $("su_name").value.trim(), uname = normUser($("su_user").value), email = $("su_email").value.trim().toLowerCase();
    const phone = cleanPhone($("su_phone") && $("su_phone").value), password = $("su_pass").value;
    const err = m => { $("su_err").textContent = m; };
    if (!name) return err("Enter your first name.");
    if (!USERNAME_RE.test(uname)) return err("Username: 3 to 20 letters, numbers, dots or underscores.");
    if (!EMAIL_OK(email)) return err("Enter a valid email, like name@gmail.com.");
    if (!PHONE_OK(phone)) return err("Enter a valid phone number, like +91 98765 43210, or leave it empty.");
    if (password.length < 8) return err("Password needs at least 8 characters.");
    err("Checking…");
    try {
      const [u, e] = await Promise.all([api("available", { username: uname }), api("available", { email })]);
      if (!u.ok) return err("That username is taken. Try another.");
      if (!e.ok) return err("That email already has an account. Log in instead.");
    } catch (x) { return err(x.message); }
    err("");
    pending = { email, phone, password };
    Object.assign(user, { name, username: uname, email });
    show("ob1");
  };
  ACT.login = async () => {
    const email = $("li_email").value.trim().toLowerCase(), password = $("li_pass").value;
    const err = m => { $("li_err").textContent = m; };
    if (!EMAIL_OK(email)) return err("Enter a valid email, like name@gmail.com.");
    if (!password) return err("Enter your password.");
    const btn = document.querySelector("#login [data-act='login']"); if (btn) btn.disabled = true;
    err("");
    try {
      const b = await api("auth.login", { email, password });
      $("li_pass").value = "";
      applyBundle(b);
      openApp();
      loadDirectory();
      runSI2(true);
      loadExtras();
      toast(`Welcome back, ${firstOf(user.name)}.`);
    } catch (e) { err(e.message); }
    finally { if (btn) btn.disabled = false; }
  };
  ACT.forgot = () => toast("Password reset by email is coming soon. For now, ask the Social Inference team to reset it.");
  /* The onboarding back button goes back to sign-up */
  const origShowWelcome = ACT.showWelcome;
  ACT.showWelcome = () => live.hasProfile ? origShowWelcome() : show("signup");
  /* The last onboarding step creates the account on the server */
  const origFinish = ACT.finishOnboarding;
  ACT.finishOnboarding = async el => {
    if (live.hasProfile) return origFinish(el);
    if (!pending) return show("signup");
    const btn = document.querySelector("#ob3 [data-act='finishOnboarding']");
    if (btn) btn.disabled = true;
    try {
      const b = await api("setup", { name: user.name, username: user.username, email: pending.email, phone: pending.phone,
        password: pending.password, city: user.city, interests: user.interests, open: user.open, rules: user.rules });
      pending = null;
      const photo = user.photo;
      applyBundle(b);
      origFinish(el);
      loadDirectory();
      await claimInvite();
      runSI2(false);
      await loadExtras();
      if (photo && /^data:image\//.test(photo)) shrinkUrl(photo, 512).then(data => api2("photo.avatar", { dataUrl: data }))
        .then(r => { user.photo = r.url; $("meBtn").innerHTML = `<img src="${esc(r.url)}" alt="">`; renderHome(); }).catch(() => {});
      if (user.dating) api2("dating.set", { on: true, confirm18: true }).catch(() => {});
    } catch (e) {
      fail(e);
      if (/username|email|phone|password/i.test(e.message)) { show("signup"); $("su_err").textContent = e.message; }
    } finally { if (btn) btn.disabled = false; }
  };
  ACT.introStart = () => { if (live.hasProfile) { hideIntro(); openApp(); } else showAuth("signup"); };
  ACT.introSkip = () => { if (live.hasProfile) { hideIntro(); openApp(); } else showAuth("login"); };

  /* ---------- Securing an account made before logins existed, and Login & security in Settings ---------- */
  function securePanel(mode) {   // mode: "secure" (first time, required) or "edit"
    let s = $("secureRoot");
    if (!s) { s = document.createElement("section"); s.id = "secureRoot"; s.className = "ob"; $("phone").appendChild(s); }
    const edit = mode === "edit";
    s.innerHTML = `<div class="ob-top">${edit ? `<button class="back" data-act="secureClose" aria-label="Back">${ICON.back}</button>` : "<span></span>"}<span></span></div>
      <div class="ob-body">
        <h2 class="display">${edit ? "Login and<br>security" : "Secure your<br>account"}</h2>
        <p class="lead">${edit ? "Change your email, phone or password. Your current password is needed for any change."
          : "Add an email and a password so you can log in on any phone. Your phone number is optional."}</p>
        ${edit ? `<label class="fld-label" for="sc_cur">Current password</label><input class="field" id="sc_cur" type="password" autocomplete="current-password" placeholder="Current password" />` : ""}
        <label class="fld-label" for="sc_email">Email</label><input class="field" id="sc_email" type="email" autocomplete="email" placeholder="name@gmail.com" value="${esc(user.email || "")}" />
        <label class="fld-label" for="sc_phone">Phone (optional)</label><input class="field" id="sc_phone" type="tel" autocomplete="tel" placeholder="+91 98765 43210" value="${esc(user.phone || "")}" />
        <label class="fld-label" for="sc_pass">${edit ? "New password (leave empty to keep it)" : "Password"}</label><input class="field" id="sc_pass" type="password" autocomplete="new-password" placeholder="8+ characters" data-enter="secureSave" />
        <div class="err" id="sc_err"></div>
      </div>
      <div class="ob-foot"><button class="btn-blue" data-act="secureSave" data-mode="${mode}">${edit ? "Save changes" : "Save and continue"}</button></div>`;
    s.classList.remove("hidden");
  }
  ACT.secureClose = () => { const s = $("secureRoot"); if (s) s.classList.add("hidden"); };
  ACT.secureSave = async el => {
    const mode = (el && el.dataset && el.dataset.mode) || (user.secured ? "edit" : "secure");
    const email = $("sc_email").value.trim().toLowerCase(), phone = cleanPhone($("sc_phone").value), password = $("sc_pass").value;
    const err = m => { $("sc_err").textContent = m; };
    if (!EMAIL_OK(email)) return err("Enter a valid email, like name@gmail.com.");
    if (!PHONE_OK(phone)) return err("Enter a valid phone number, like +91 98765 43210, or leave it empty.");
    if ((mode === "secure" || password) && password.length < 8) return err("Password needs at least 8 characters.");
    err("Saving…");
    try {
      const r = mode === "secure" ? await api("auth.secure", { email, phone, password })
        : await api("auth.update", { current: $("sc_cur").value, email, phone, ...(password ? { password } : {}) });
      user.email = r.email; user.phone = r.phone; user.secured = true;
      ACT.secureClose();
      toast(mode === "secure" ? "Account secured. You can log in on any phone now." : password ? "Saved. Other phones will need to log in again." : "Saved.");
      if (!$("fullSettings").classList.contains("hidden")) renderSettings();
    } catch (e) { err(e.message); }
  };
  const origRenderSettings = renderSettings;
  renderSettings = function () {
    origRenderSettings();
    const label = [...document.querySelectorAll("#fullSettings .label")].find(l => /your ai/i.test(l.textContent));
    if (!label) return;
    label.insertAdjacentHTML("beforebegin", `<div class="label">Login and security</div>
      <button class="set-row" data-act="openSecurity"><span><b>Email, phone and password</b><small>${esc(user.secured ? user.email + (user.phone ? " · " + user.phone : "") : "Not set yet: add them so you don't lose your account")}</small></span><span class="go">›</span></button>`);
  };
  ACT.openSecurity = () => securePanel(user.secured ? "edit" : "secure");
  /* Log out: this phone forgets the account; log in again with email and password */
  ACT.logout = async () => {
    if (!user.secured) { toast("Add an email and password first, or you won't be able to log back in."); return securePanel("secure"); }
    try { await api("auth.logout"); } catch (e) { /* log out on this phone anyway */ }
    try { localStorage.removeItem(KEY_NAME); } catch (e) { /* fine */ }
    location.replace(location.pathname);
  };

  /* ---------- Saving: info list, thoughts, profile, settings ---------- */
  const save = fields => api("update", fields).catch(fail);
  addInfoText = function (raw, share = true) {
    const text = String(raw || "").trim().replace(/\s+/g, " ");
    if (text.length < 4) { toast("Write a little more first."); return false; }
    if (SENSITIVE.test(text)) { toast("That looks private. Keep it out of your info list."); return false; }
    if (user.info.some(i => i.text.toLowerCase() === text.toLowerCase())) { toast("That's already on your list."); return false; }
    const tmp = { id: -Date.now(), text, share, reach: 0, added: new Date() };
    user.info.unshift(tmp);
    briefExtra.unshift({ u: "me", k: "Info", t: `"${text}" ${share ? "is on your info list. AIs can match on it." : "is saved privately for your AI."}` });
    api("info.add", { text, share }).then(r => { tmp.id = r.item.id; refresh(); })
      .catch(e => { user.info = user.info.filter(i => i !== tmp); fail(e); refresh(); });
    logAi("New info added. SI2 will match it in the next run.");
    return true;
  };
  const origInfoShare = ACT.infoShare;
  ACT.infoShare = el => {
    origInfoShare(el);
    const it = user.info.find(i => i.id === Number(el.dataset.id));
    if (it && it.id > 0) api("info.share", { id: it.id, share: it.share }).catch(fail);
  };
  const origInfoDel = ACT.infoDel;
  ACT.infoDel = el => { const id = Number(el.dataset.id); origInfoDel(el); if (id > 0) api("info.del", { id }).catch(fail); };

  postThought = function (text, share, lang = "English", tone = 0) {
    text = String(text || "").trim();
    if (text.length < 4) { toast("Write a little more first."); return false; }
    if (SENSITIVE.test(text)) { toast("That looks private. Keep it out of your thoughts."); return false; }
    thoughts.unshift({ id: -Date.now(), text, lang, tone, t: "just now", likes: 0, liked: false, share, replies: [] });
    toast(share ? "Added to your AI. Other AIs are replying…" : "Added to your AI. It stays private.");
    api("thought.add", { text, share, lang, tone })
      .then(b => { applyBundle(b); refresh(); if (share) toast("Other AIs replied to your thought."); })
      .catch(e => { thoughts.shift(); fail(e); refresh(); });
    return true;
  };
  ACT.thLike = el => {
    const n = thoughts.find(x => x.id === Number(el.dataset.id)); if (!n) return;
    n.liked = !n.liked; n.likes += n.liked ? 1 : -1;
    if (n.liked) live.liked.add(n.id); else live.liked.delete(n.id);
    renderThoughts();
    if (n.id > 0) api("thought.like", { id: n.id, on: n.liked }).catch(fail);
  };

  const wrapChg = (name, fieldsOf) => { const o = CHG[name]; CHG[name] = el => { o(el); const f = fieldsOf(); if (f) save(f); }; };
  wrapChg("pname", () => ({ name: user.name }));
  wrapChg("bio", () => ({ bio: user.bio }));
  wrapChg("web", () => ({ website: user.website }));
  const wrapAct = (name, fieldsOf) => { const o = ACT[name]; ACT[name] = el => { o(el); const f = fieldsOf(); if (f) save(f); }; };
  wrapAct("vis", () => ({ visibility: user.visibility }));
  wrapAct("toggleBot", () => ({ aiActive: user.botActive }));
  wrapAct("rule", () => live.hasProfile ? { rules: user.rules } : null);
  wrapAct("acctSave", () => ({ account: user.account }));
  wrapAct("postJob", () => ({ account: user.account }));
  wrapAct("saveLB", () => live.hasProfile && user.lifeBrief ? { lifeBrief: user.lifeBrief } : null);

  /* ---------- People: search, profiles, follow ---------- */
  const origSearch = renderSearchResults;
  let searchT = 0;
  renderSearchResults = function (q) {
    origSearch(q);
    clearTimeout(searchT);
    const term = normUser(q);
    if (term.length < 2) return;
    searchT = setTimeout(async () => {
      try {
        const r = await api("search", { q: term });
        (r.people || []).forEach(addPerson);
        const box = $("userSearch");
        if (box && normUser(box.value) === term) origSearch(box.value);
      } catch (e) { /* keep what's shown */ }
    }, 250);
  };
  const origViewUser = ACT.viewUser;
  ACT.viewUser = async el => {
    const u = el.dataset.u;
    if (u === user.username) return origViewUser(el);
    if (dirUser(u)) origViewUser(el);
    try {
      const r = await api("user", { username: u });
      addPerson(r.user);
      Object.assign(PROFILE_EXTRA[u], { followers: r.user.followers - (user.following.includes(u) ? 1 : 0), following: r.user.following });
      if (r.user.isFollowing && !user.following.includes(u)) user.following.push(u);
      const prof = $("fullProfile");
      if (prof.classList.contains("hidden")) origViewUser(el);
      else if (prof.querySelector(".ig-handle") && prof.querySelector(".ig-handle").textContent === "@" + u) renderUserProfile(u);
    } catch (e) { fail(e); }
  };
  const origFollow = ACT.follow;
  ACT.follow = el => {
    const u = el.dataset.u;
    origFollow(el);
    api("follow", { username: u }).catch(e => { user.following = user.following.filter(x => x !== u); fail(e); renderHome(); });
  };
  const origDecide = ACT.decide;
  ACT.decide = el => {
    const id = Number(el.dataset.id), ok = el.dataset.ok === "1";
    origDecide(el);
    api("request.decide", { id, ok }).then(() => api("me")).then(b => { applyBundle(b); refresh(); }).catch(fail);
  };

  /* ---------- Chats with people: send, load, and check for new messages every few seconds ---------- */
  const lastId = k => (chats[k] ? chats[k].human.reduce((n, m) => Math.max(n, m.id || 0), 0) : 0);
  sendText = function (k, t) {
    if (!chats[k]) chats[k] = { status: "Chat open", ai: [], human: [] };
    const tmp = { m: "me", t };
    chats[k].human.push(tmp); renderChats();
    api("chat.send", { username: k, text: t })
      .then(r => { tmp.id = r.message.id; return pollChat(k); })
      .catch(e => { chats[k].human = chats[k].human.filter(m => m !== tmp); if (ui.chatOpenId === k) renderChats(); fail(e); });
  };
  async function pollChat(k) {
    if (!k || !chats[k]) return;
    try {
      const r = await api("chat.poll", { username: k, after: lastId(k) });
      const have = new Set(chats[k].human.map(m => m.id).filter(Boolean));
      const add = (r.messages || []).filter(m => !have.has(m.id)).map(bubble(k));
      if (!add.length) return;
      chats[k].human.push(...add);
      const box = $("chatIn"), draft = box ? box.value : "";
      if (ui.chatOpenId === k && ui.chatSeg === "people" && !$("fullChats").classList.contains("hidden")) {
        renderChats();
        const b2 = $("chatIn"); if (b2 && draft) b2.value = draft;
        const el = $("fullChats"); el.scrollTop = el.scrollHeight;
      }
    } catch (e) { /* try again next tick */ }
  }
  setInterval(() => {
    if (document.hidden || !live.hasProfile) return;
    if (ui.chatOpenId && ui.chatSeg === "people" && !$("fullChats").classList.contains("hidden")) pollChat(ui.chatOpenId);
  }, 4000);
  const origMessageUser = ACT.messageUser;
  ACT.messageUser = el => { origMessageUser(el); loadChat(el.dataset.u); };
  const origOpenThread = ACT.openThread;
  ACT.openThread = el => { origOpenThread(el); if (ui.chatSeg === "people") pollChat(el.dataset.id); };
  async function loadChat(u) {
    try {
      const r = await api("chat.open", { username: u });
      addPerson(r.person);
      const k = u;
      if (!chats[k]) chats[k] = { status: "Chat open", ai: [], human: [] };
      const local = chats[k].human.filter(m => !m.id);
      chats[k].human = r.messages.map(bubble(k)).concat(local);
      if (ui.chatOpenId === k) renderChats();
    } catch (e) { fail(e); }
  }

  /* ---------- Groups stay a local preview: give them sample members that exist on the server ---------- */
  function liveGroups() {
    const pick = ["ana_designs", "dev.shah", "zara.khan", "ravi.menon"].filter(u => people[u]);
    groups.forEach((g, i) => { g.members = ["me", ...pick.slice(i % 2, i % 2 + 3)]; g.admin = g.members[1] || "me"; });
  }

  /* ---------- The rest of the app: groups, market, jobs, dating, photos, invites, promotions (the "si-app" function) ---------- */
  const API2 = API.replace(/\/si\/?$/, "/si-app");
  async function api2(action, data) {
    let r;
    try {
      r = await fetch(API2, { method: "POST", headers: { "content-type": "application/json", "x-device-key": deviceKey(),
        apikey: window.SI_CONFIG.key || "" }, body: JSON.stringify(Object.assign({ action }, data || {})) });
    } catch (e) { throw new Error("Can't reach Social Inference. Check your internet."); }
    let j = {};
    try { j = await r.json(); } catch (e) { /* not JSON */ }
    if (!r.ok) throw new Error(j.error || "Something went wrong. Try again.");
    return j;
  }
  window.siApi2 = api2;
  const replaceAll = (arr, items) => { arr.length = 0; items.forEach(x => arr.push(x)); };
  const feedItem = m => m.kind === "sys" ? { sys: true, t: m.t, id: m.id }
    : { human: true, t: m.t, mine: !!m.mine, u: m.u, a: m.mine ? "me" : m.u, id: m.id };
  const aiLine = (g, m) => [`$ si2 exchange ${slug(m.u === "me" ? "me" : m.u)}.ai ${slug((m.meta && m.meta.to) || "group")}.ai --group ${slug(g.name)}`,
    `  > "${String(m.t).slice(0, 90)}"`, `  clean(reply) ... ${m.meta && m.meta.keep ? "keep" : "drop"}`, ``];
  function applyGroups(list) {
    const open = ui.grpId;
    replaceAll(groups, (list || []).map(g => {
      const old = groups.find(x => x.id === g.id);
      return { id: g.id, name: g.name, topic: g.topic, members: g.members.filter(k => k === "me" || people[k]),
        admin: g.admin, joined: true, isCity: g.isCity, lastId: old ? old.lastId : 0, log: old ? old.log : null,
        feed: old && old.feed.length ? old.feed : g.last ? [g.last.kind === "sys" ? { sys: true, t: g.last.t } : { human: true, t: g.last.t, mine: g.last.mine, u: "" }] : [] };
    }));
    if (open && !groups.find(g => g.id === open)) ui.grpId = null;
  }
  async function loadExtras() {
    try {
      const x = await api2("extras");
      (x.people || []).forEach(addPerson);
      applyGroups(x.groups);
      replaceAll(listings, (x.listings || []).map(l => ({ id: l.id, kind: l.kind, title: l.title, price: l.price, area: l.area, u: l.u })));
      replaceAll(jobs, (x.jobs || []).map(j => ({ id: j.id, co: j.co, role: j.role, tags: j.tags || [], pay: j.pay, mine: j.mine })));
      Object.keys(applied).forEach(k => delete applied[k]);
      (x.jobs || []).forEach(j => { if (j.applied) applied[j.id] = j.applied; });
      replaceAll(PROMOS, (x.promos || []).map(p => ({ id: p.id, tag: p.tag, name: p.name, line: p.line, vis: p.vis, c: p.c, cta: p.cta, url: p.url, ads: p.ads })));
      replaceAll(moneyDeals, (x.deals || []).map(d => ({ id: d.id, item: d.item, price: d.price, seller: d.seller, buyer: d.buyer, group: d.where || "your city", status: "matched" })));
      user.invites = x.invites || 0;
      user.bots.money = !!x.money;
      const m = x.me || {};
      user.photo = m.photo || null;
      user.relationship = m.relationship || "";
      user.dating = !!m.dating;
      user.verified = !!m.verified;
      user.aiPerms = Object.assign({ groups: false, move: false }, m.aiPerms || {});
      user.photos = (x.photos || []).map(p => ({ id: p.id, src: p.src, share: p.share }));
      $("meBtn").innerHTML = user.photo ? `<img src="${esc(user.photo)}" alt="">` : initial(user.name);
      refresh();
      if (!$("fullChats").classList.contains("hidden") && !ui.chatOpenId) renderChats();
      if (!$("fullStore").classList.contains("hidden")) renderStore();
    } catch (e) { /* the rest of the app still works */ }
  }
  window.siLoadExtras = loadExtras;

  /* Groups: open, send, poll, create, add, remove, leave, delete */
  const origOpenGroup = ACT.openGroup;
  ACT.openGroup = async el => {
    origOpenGroup(el);
    const g = groups.find(x => x.id === el.dataset.id); if (!g) return;
    try {
      const r = await api2("group.open", { id: g.id });
      g.feed = r.messages.filter(m => m.kind !== "ai").map(feedItem);
      g.log = [].concat(...r.messages.filter(m => m.kind === "ai").slice(-6).map(m => aiLine(g, m)));
      g.lastId = r.messages.reduce((n, m) => Math.max(n, m.id), 0);
      if (ui.grpId === g.id && !$("fullGroup").classList.contains("hidden") && ui.grpView === "chat") renderGroupScreen(g);
    } catch (e) { fail(e); }
  };
  groupTick = async function (id) {   // replaces the demo's made-up lines: real messages from the server
    const g = groups.find(x => x.id === id);
    if (!g || grpOpenId !== id || document.hidden) return;
    try {
      const r = await api2("group.poll", { id, after: g.lastId || 0, scan: ui.grpMode === "ai" });
      if (!r.messages.length || grpOpenId !== id) return;
      g.lastId = r.messages.reduce((n, m) => Math.max(n, m.id), g.lastId || 0);
      const said = r.messages.filter(m => m.kind !== "ai" && !g.feed.some(f => f.id === m.id));
      const ai = r.messages.filter(m => m.kind === "ai");
      if (ai.length) { g.log = (g.log || []).concat(...ai.map(m => aiLine(g, m))); si2Feed([].concat(...ai.map(m => aiLine(g, m)))); }
      if (said.length) {
        g.feed.push(...said.map(feedItem));
        const feed = $("grpFeed");
        if (feed) { const empty = feed.querySelector(".empty"); if (empty) empty.remove();
          said.forEach(m => feed.insertAdjacentHTML("beforeend", grpBubble(feedItem(m)))); feed.scrollTop = feed.scrollHeight; }
      }
    } catch (e) { /* try again next tick */ }
  };
  ACT.grpSend = async () => {
    const g = curGroup(), input = $("grpInput"); if (!g || !input) return;
    const t = input.value.trim(); if (!t) return;
    input.value = "";
    try { await api2("group.send", { id: g.id, text: t }); groupTick(g.id); input.focus(); }
    catch (e) { input.value = t; fail(e); }
  };
  ACT.nextGroup = async () => {
    if (!ui.gName) { toast("Give your group a name."); return; }
    try {
      const r = await api2("group.create", { name: ui.gName });
      ui.gName = "";
      applyGroups(r.groups);
      ACT.openGroup({ dataset: { id: r.id } });
      toast("Group created. Add people from the group's info.");
    } catch (e) { fail(e); }
  };
  const groupCall = (action, after) => async el => {
    const g = curGroup(); if (!g) return;
    try {
      const r = await api2(action, { id: g.id, username: el && el.dataset ? (el.dataset.u || el.dataset.k) : undefined });
      applyGroups(r.groups);
      after(g);
    } catch (e) { fail(e); }
  };
  ACT.grpAdd = groupCall("group.add", g => { toast("Added, with their AI."); ui.grpView = "info"; const n = curGroup(); if (n) renderGroupScreen(n); });
  ACT.grpRemove = groupCall("group.remove", () => { toast("Removed. Their AI left too."); const n = curGroup(); if (n) renderGroupScreen(n); });
  ACT.grpLeave = groupCall("group.leave", g => { toast(`You left ${g.name}.`); exitGroupScreen(); });
  ACT.grpDelete = groupCall("group.delete", g => { toast(`${g.name} deleted.`); exitGroupScreen(); });

  /* Market listings */
  ACT.postListing = async () => {
    const title = ($("lsTitle").value || "").trim(), price = ($("lsPrice").value || "").trim(), area = ($("lsArea").value || "").trim();
    if (!title || !price) { toast("Add a title and a price."); return; }
    try {
      await api2("listing.add", { kind: ui.lsKind, title, price, area });
      ui.postOpen = false; toast("Listing posted nearby.");
      await loadExtras(); sheetTab("explore");
    } catch (e) { fail(e); }
  };

  /* Jobs */
  ACT.applyJob = async el => {
    const id = el.dataset.id, j = jobs.find(x => x.id === id); if (!j || applied[id]) return;
    try { const r = await api2("job.apply", { id }); applied[id] = r.note; toast(`Your AI applied to ${j.co}.`); sheetTab("explore"); }
    catch (e) { fail(e); }
  };
  const origPostJob = ACT.postJob;
  ACT.postJob = async () => {
    const role = (window.prompt("Which role are you hiring for? e.g. Barista, Web developer") || "").trim();
    if (!role) return;
    const pay = (window.prompt("Pay, e.g. ₹25k / month (optional)") || "").trim();
    try {
      await api2("job.post", { role, pay, tags: [user.account.company.category].filter(Boolean) });
      origPostJob();
      save({ account: user.account });
      loadExtras();
    } catch (e) { fail(e); }
  };

  /* Promotions and advertising */
  ACT.promoGo = el => {
    const x = PROMOS[+el.dataset.i]; if (!x) return;
    if (x.ads) { api2("ad.lead", { source: "home" }).then(() => toast("Thanks! We'll contact you about advertising."), fail); return; }
    api2("promo.click", { id: x.id }).catch(() => {});
    const url = safeUrl(x.url);
    if (url) window.open(url, "_blank", "noopener"); else toast(`Offer from ${x.name} saved.`);
  };
  ACT.promoteBiz = () => api2("ad.lead", { source: "business", business: user.account.company.name })
    .then(() => toast("Request sent. We'll contact you about the Home promotions slot."), fail);

  /* Invites: your link carries your username; whoever joins with it counts towards Money Maker */
  inviteLink = function () { return location.origin + "/?ref=" + encodeURIComponent(user.username || ""); };
  countInvite = function () { /* only real sign-ups through your link count now */ };
  try {
    const ref = new URLSearchParams(location.search).get("ref");
    if (ref && USERNAME_RE.test(ref.toLowerCase())) localStorage.setItem("si_ref", ref.toLowerCase());
  } catch (e) { /* no storage */ }
  async function claimInvite() {
    let ref = ""; try { ref = localStorage.getItem("si_ref") || ""; } catch (e) { /* none */ }
    if (!ref || ref === user.username) return;
    try { const r = await api2("invite.claim", { ref }); try { localStorage.removeItem("si_ref"); } catch (e) { /* fine */ }
      if (r.ok && r.person) { addPerson(r.person); toast(`You and @${r.person.username} now follow each other.`); runSI2(true); } }
    catch (e) { /* not important enough to bother the person */ }
  }
  ACT.moneyIntro = async el => {
    const d = moneyDeals.find(x => x.id === el.dataset.id); if (!d) return;
    try {
      await api2("money.intro", { id: d.id });
      d.status = "talking"; renderAI();
      toast(`Introduced. ${d.seller} and ${d.buyer} each got a request from you.`);
    } catch (e) { fail(e); }
  };

  /* Photos: shrunk on the phone first, then stored in Supabase Storage */
  function shrink(file, max) {
    return new Promise((resolve, reject) => {
      if (!file || !/^image\//.test(file.type)) return reject(new Error("Choose an image file."));
      const img = new Image(), url = URL.createObjectURL(file);
      img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height));
        const c = document.createElement("canvas"); c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url);
        resolve(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That image couldn't be read.")); };
      img.src = url;
    });
  }
  function shrinkUrl(src, max) {   // the photo picked during onboarding, before the account existed
    return fetch(src).then(r => r.blob()).then(b => shrink(new File([b], "photo", { type: b.type || "image/jpeg" }), max));
  }
  CHG.avatar = async el => {
    try { const data = await shrink(el.files && el.files[0], 512); toast("Uploading…");
      const r = await api2("photo.avatar", { dataUrl: data }); setAvatar(r.url); toast("Profile photo updated."); }
    catch (e) { fail(e); }
  };
  ACT.removeAvatar = async () => {
    try { await api2("photo.avatar", { dataUrl: "" }); setAvatar(null); toast("Profile photo removed."); } catch (e) { fail(e); }
  };
  CHG.addPhoto = async el => {
    try { const data = await shrink(el.files && el.files[0], 1280); toast("Uploading…");
      const r = await api2("photo.add", { dataUrl: data }); user.photos.unshift(r.photo); ACT.openEdit(); }
    catch (e) { fail(e); }
  };
  const origTogglePhoto = ACT.togglePhoto;
  ACT.togglePhoto = el => {
    origTogglePhoto(el);
    const it = user.photos.find(p => p.id === Number(el.dataset.id));
    if (it) api2("photo.share", { id: it.id, share: it.share }).catch(fail);
  };

  /* Settings: relationship status, what your AI may do, dating (18+) */
  const origRel = CHG.rel;
  CHG.rel = el => { origRel(el); api2("settings", { relationship: user.relationship }).catch(fail); };
  const origPerm = ACT.togglePerm;
  ACT.togglePerm = el => { origPerm(el); api2("settings", { aiPerms: user.aiPerms }).catch(fail); };
  const ask18 = () => window.confirm("Dating is for adults only. Are you 18 or older?");
  ACT.toggleDating = async () => {
    const on = !user.dating;
    if (on && !ask18()) return;
    try { await api2("dating.set", { on, confirm18: on }); user.dating = on; renderSettings(); toast(on ? "Dating is on." : "Dating is off."); }
    catch (e) { fail(e); }
  };
  ACT.datingOnb = () => { if (!user.dating && !ask18()) return; user.dating = !user.dating; renderOb2(); };

  /* Dating: real people who turned it on. Meeting needs both people verified by the team. */
  async function loadDating() {
    try {
      const r = await api2("dating.next");
      replaceAll(dating, (r.people || []).map(p => ({ u: p.username, n: firstOf(p.full), age: "", area: p.area || p.city, bio: p.bio || "",
        verified: !!p.verified, c: "#E1EEFF", t: p.c, i: firstOf(p.full).charAt(0), ai: p.ai, tags: p.interests || [], spot: "Cafe corner", when: "Saturday, 5 pm" })));
      ui.dIdx = 0;
    } catch (e) { fail(e); }
  }
  const origOpenDating = ACT.openDating;
  ACT.openDating = async () => { origOpenDating(); if (user.dating) { await loadDating(); renderDating(); } };
  ACT.restartDating = async () => { await loadDating(); renderDating(); };
  const datingAct = (action, after) => async () => {
    const p = dating[ui.dIdx]; if (!p) return;
    try { const r = await api2("dating.act", { username: p.u, act: action }); after(p, r); } catch (e) { fail(e); }
  };
  ACT.dPass = datingAct("pass", p => { toast(`Passed on ${p.n}.`); ui.dIdx++; renderDating(); });
  ACT.dReport = datingAct("report", () => { toast("Report sent. Our team will review this profile."); ui.dIdx++; renderDating(); });
  ACT.dLike = datingAct("like", (p, r) => {
    if (r.needsVerify) toast(user.verified ? `${p.n} still needs to verify before you can meet.` : "Saved. You both need to be verified before meeting.");
    else if (r.match) { ui.dProposal = p; renderDating(); return; }
    else toast(`Liked. If ${p.n} likes you too, your AIs will suggest a plan.`);
    ui.dIdx++; renderDating();
  });
  ACT.sendPlan = async () => {
    const p = ui.dProposal; if (!p) return;
    try { await api2("dating.plan", { username: p.u, spot: p.spot, when: p.when }); toast(`Meetup request sent to ${p.n}.`); ui.dProposal = null; ui.dIdx++; renderDating(); }
    catch (e) { fail(e); }
  };

  /* ---------- Boot ---------- */
  function errorScreen(msg) {
    hideIntro();
    let s = $("liveErr");
    if (!s) { s = document.createElement("section"); s.id = "liveErr"; s.className = "ob"; $("phone").appendChild(s); }
    s.innerHTML = `<div class="ob-body"><h2 class="display">Can't<br>connect</h2><p class="lead">${esc(msg)}</p></div>
      <div class="ob-foot"><button class="btn-blue" data-act="liveRetry">Try again</button></div>`;
    s.classList.remove("hidden");
  }
  ACT.liveRetry = () => { const s = $("liveErr"); if (s) s.classList.add("hidden"); window.siLiveBoot(); };
  window.siLiveBoot = async function () {
    AUTH_SCREENS.forEach(s => $(s).classList.add("hidden"));
    // clear the demo people and conversations; the server fills them in
    DIRECTORY.length = 0;
    Object.keys(PROFILE_EXTRA).forEach(k => delete PROFILE_EXTRA[k]);
    Object.keys(people).forEach(k => delete people[k]);
    Object.keys(chats).forEach(k => delete chats[k]);
    requests.length = 0; thoughts.length = 0; BRIEF_POOL.length = 0;
    user.following = []; user.followers = []; user.info = [];
    fillMascots();
    playIntro();
    try {
      const [b] = await Promise.all([api("me"), api("directory").then(r => (r.people || []).forEach(addPerson)).catch(() => {})]);
      liveGroups();
      liveAuthScreens();
      if (!b.me) { live.ready = true; return; }   // logged out: the intro's buttons lead to sign-up or log-in
      applyBundle(b);
      live.ready = true;
      openApp();   // the intro stays on top until the person taps through it
      liveAuthScreens();
      if (!user.secured) securePanel("secure");
      runSI2(true);
      loadExtras();
    } catch (e) { errorScreen(e.message); }
  };
})();
