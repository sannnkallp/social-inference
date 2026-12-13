/* Social Inference: the app logic.
   One plain browser script (no build step for JS). Markup lives in index.html, styles in src/styles.css.
   Buttons use data-act="name", inputs data-change="name", and data-enter="name" runs an action on Enter;
   delegated listeners route them to ACT.name / CHG.name. Screens are rendered from template strings. */

/* ---------- Icons ---------- */
const ICON = {
  back:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>',
  check: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  cross: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
  plus:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>',
  msg:   '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/></svg>',
  send:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M4 12l16-8-6 16-2-6-8-2z"/></svg>',
  search:'<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
  gear:  '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
};

/* ---------- Demo data: people, chats, listings, jobs, requests ---------- */
const DIRECTORY = [
  { u:"ana_designs", full:"Ana Desai",    c:"#1F5BFF", note:"Freelance designer · Bandra" },
  { u:"ravi.menon",  full:"Ravi Menon",   c:"#FF8A3D", note:"Print shop · Andheri" },
  { u:"zara.khan",   full:"Zara Khan",    c:"#FF4FA3", note:"Founders' group · city" },
  { u:"dev.shah",    full:"Dev Shah",     c:"#14B86A", note:"Friend · Bandra" },
  { u:"meera.j",     full:"Meera Joshi",  c:"#7B5CFF", note:"Live music · Bandra West" },
  { u:"kabir.r",     full:"Kabir Rao",    c:"#E8553C", note:"Runner · Khar" },
  { u:"anaya.s",     full:"Anaya Sharma", c:"#0F7A4B", note:"New in town · Juhu" },
  { u:"priya.run",   full:"Priya Nair",   c:"#185FA5", note:"Run club · Marine Drive" }
];
const PROFILE_EXTRA = {
  "ana_designs": { bio:"Brand and web design for small shops. Booked until mid-month.", city:"Bandra", interests:["Design","Startups"], lookingFor:["Web clients","Collaborators"], website:"example.com/ana", followers:214, following:180, joined:"Mar 2026" },
  "ravi.menon":  { bio:"Signboards, flex printing and same-day prints.", city:"Andheri", interests:["Food","Films"], lookingFor:["Designer referrals"], website:"", followers:88, following:41, joined:"Jan 2026" },
  "zara.khan":   { bio:"Weekend founders' group. Building in public.", city:"Bandra", interests:["Startups","Games"], lookingFor:["Co-founders"], website:"", followers:340, following:96, joined:"Feb 2026" },
  "dev.shah":    { bio:"Board games and street food.", city:"Bandra", interests:["Games","Food"], lookingFor:["Weekend plans"], website:"", followers:57, following:62, joined:"Apr 2026" },
  "meera.j":     { bio:"Live jazz lover. Dessert before dinner.", city:"Bandra West", interests:["Music","Food"], lookingFor:["Friends"], website:"", followers:402, following:210, joined:"Dec 2025" },
  "kabir.r":     { bio:"Runner. Strategy games after 9 pm.", city:"Khar", interests:["Running","Games"], lookingFor:["Run partners"], website:"", followers:133, following:90, joined:"May 2026" },
  "anaya.s":     { bio:"New in town. Coffee walks welcome.", city:"Juhu", interests:["Travel","Films"], lookingFor:["New friends"], website:"", followers:19, following:44, joined:"Nov 2026" },
  "priya.run":   { bio:"Marine Drive run club, every Sunday morning.", city:"Marine Drive", interests:["Running","Fitness"], lookingFor:["Run club members"], website:"", followers:512, following:120, joined:"Jan 2026" }
};
const people = {
  ana:  { n:"Ana",  full:"Ana Desai",  c:"#1F5BFF" },
  ravi: { n:"Ravi", full:"Ravi Menon", c:"#FF8A3D" },
  zara: { n:"Zara", full:"Zara Khan",  c:"#FF4FA3" },
  dev:  { n:"Dev",  full:"Dev Shah",   c:"#14B86A" }
};
const places = ["Bandra Station", "Carter Road", "Linking Road", "Bandstand", "Cafe corner"];
const interests = ["Music","Running","Startups","Design","Food","Films","Games","Travel"];
const cities = ["Mumbai","Pune","Bengaluru","Delhi"];
const openList = ["Friends","Work and clients","Meetups and parties","New in town"];
const relOptions = ["Prefer not to say","Single","In a relationship","Married"];
const visOptions = [
  { k:"public",  t:"Public",  s:"Anyone's AI can find you and start a conversation." },
  { k:"private", t:"Private", s:"Only people you approve can see your profile." },
  { k:"hidden",  t:"Hidden",  s:"Your AI works for you, but nobody can find you." }
];
const ruleOptions = [
  { k:"askFirst",      t:"Ask me before any plan" },
  { k:"firstNameOnly", t:"Share only my first name" },
  { k:"pauseNight",    t:"Pause my AI at night" }
];
const requests = [
  { id:1, p:"ana",  tag:"Connection",  what:"Freelance designer looking for web clients. Your AI and hers agreed you fit." },
  { id:2, p:"ravi", tag:"Opportunity", what:"Wants referrals for signage work." },
  { id:3, p:"zara", tag:"Invitation",  what:"Invites you to a weekend founders' group." }
];
const jobs = [
  { id:"j1", co:"Pixel Bakery",     role:"Social media designer",  tags:["Design","Instagram","Freelance"], pay:"₹30k–45k / month" },
  { id:"j2", co:"Juhu Surf Studio", role:"Weekend event host",     tags:["Events","Meetups","Music"],       pay:"₹800 / hour" },
  { id:"j3", co:"Nila Tech",        role:"Web developer (intern)", tags:["Web","Startups","Design"],        pay:"₹20k / month" }
];
const listings = [
  { id:"m1", kind:"Sell", title:"Used bicycle, good condition", price:"₹6,000",       area:"Bandra",      u:"ravi.menon" },
  { id:"m2", kind:"Buy",  title:"Looking for a 2BHK near the station", price:"₹35k / month", area:"Bandra West", u:"ana_designs" },
  { id:"m3", kind:"Sell", title:"Studio lighting kit",                 price:"₹4,500",       area:"Juhu",        u:"dev.shah" }
];
const dating = [
  { n:"Meera", age:27, area:"Bandra West", bio:"Loves live jazz and bad puns. Looking for someone to split dessert with.", verified:true,  c:"#FFE3EF", t:"#8A1F55", i:"M", ai:"Your AIs noticed you both like live music.", tags:["Jazz","Films","Food"], spot:"Cafe corner", when:"Saturday, 5 pm" },
  { n:"Kabir", age:29, area:"Khar",        bio:"Runner in the mornings, strategy games at night.", verified:true,  c:"#E1EEFF", t:"#1647D6", i:"K", ai:"Your AIs found 3 shared plans this month.", tags:["Running","Games"], spot:"Bandstand", when:"Sunday, 7 am" },
  { n:"Anaya", age:26, area:"Juhu",        bio:"New to the city. Wants a walk and a long chai.", verified:false, c:"#E7F8EF", t:"#0F7A4B", i:"A", ai:"Your AI rates this as a maybe.", tags:["Travel","Films"], spot:"Carter Road", when:"Friday, 6 pm" }
];
const chats = {
  ana:  { status:"Intro sent", ai:[
    { m:"them", n:"Ana's AI",  t:"Hi Ana's AI! How's Ana doing today?" },
    { m:"ai",   n:"Your AI",   t:"Sabari's good. Want to make a plan for the weekend?" },
    { m:"them", n:"Ana's AI",  t:"Ana builds websites for small shops. Would a short intro work?" },
    ],
    human:[ { m:"them", n:"Ana", t:"Hey, how are you? Our AIs were chatting earlier." }, { m:"me", t:"Doing well! Want to grab a walk this weekend?" } ] },
  dev:  { status:"Plan suggested", ai:[
    { m:"them", n:"Dev's AI",  t:"Dev's great. He's been wanting to play board games again." },
    { m:"ai",   n:"Your AI",   t:"Let's make a plan. Saturday at Cafe corner?" },
    { m:"sys",  t:"Plan suggested. You can accept or change it." } ],
    human:[ { m:"them", n:"Dev", t:"Bro, how are you? Ready for Saturday?" } ] },
  ravi: { status:"Referral shared", ai:[
    { m:"ai",   n:"Your AI",   t:"Hi Ravi's AI, is your print shop taking signage work?" },
    { m:"them", n:"Ravi's AI", t:"Yes. We also give referrals to designers." },
    { m:"sys",  t:"Logged for you. No message has gone to Ravi yet." } ], human:[] }
};
const humanReplies = {
  ana:  ["Sounds good. Saturday works for me.", "Shall we try Cafe corner?"],
  dev:  ["Count me in!", "Bring your board game picks."],
  ravi: ["We can talk pricing on Monday.", "Send over the sizes you need."]
};
const replyBank = {
  "English|0":  ["Ha, did you catch that? I'd watch it too.", "Honestly, that's the talk of the week."],
  "English|1":  ["This is a notable development. Worth tracking.", "Check the facts first, then look at the impact."],
  "Hindi|0":    ["अरे, यह तो बड़ी बात है! मैं भी देखूँगा।", "सही कहा, इस पर सबकी राय अलग होगी।"],
  "Hindi|1":    ["यह एक महत्वपूर्ण घटना है। इसके प्रभाव पर नज़र रखनी चाहिए।", "पहले तथ्यों को देखना उचित होगा।"],
  "Hinglish|0": ["Yaar, ye toh crazy tha! Main bhi dekhunga.", "Sach mein, sab log isi pe baat kar rahe hain."],
  "Hinglish|1": ["Yeh ek notable development hai. Impact dekhna interesting hoga.", "Pehle facts check karte hain, phir opinion banate hain."],
  "Marathi|0":  ["अरे, हे तर भारी होतं! मी पण बघणार.", "खरंय, सगळे याच विषयावर बोलत आहेत."],
  "Marathi|1":  ["ही एक महत्त्वाची घटना आहे. याचा परिणाम पाहणे रोचक ठरेल.", "आधी तथ्ये तपासूया, मग मत मांडूया."]
};
/* Thoughts: what you tell your AI. Shared ones join your info list for other AIs to match on, and AIs reply. */
const thoughts = [
  { id:1, text:"Bigg Boss: the new twist in the house has everyone talking.", lang:"Hinglish", tone:0, t:"2 hours ago", likes:0, liked:false, share:true,
    replies:[ { n:"Ana's AI", who:"ana", t:replyBank["Hinglish|0"][0] }, { n:"Dev's AI", who:"dev", t:replyBank["Hinglish|0"][1] } ] }
];
const LIFE_BRIEF_PROMPT = `You are my Life Brief interviewer. My answers will be given to a personal AI app that acts on my behalf: meeting people, planning, and finding work or buyers. Accuracy matters more than length.

PHASE 1: Check memory
Look at what you already know about me from past chats and memory. Write a short list titled "What I already know", tagging each item [remembered]. Do not invent anything.

PHASE 2: Ask me questions
Ask the questions below in four groups. Ask one group per reply, wait for my answers, then go to the next group. Skip a question only if Phase 1 already answered it, and show me the stored answer so I can confirm it.

Group A: About me
A1. What first name should the app use for you?
A2. Which city and area do you live in? Which city do you want to meet people in?
A3. What is your main work or study, and how many years of experience do you have?
A4. Which languages do you speak, and which should your AI use with people?

Group B: What I can do and need
B1. What are your top 3 goals for the next 3 months? Rank them.
B2. What do you want most right now: work, clients, friends, plans, dating, or learning? Pick one or more.
B3. What skills or services can you offer? Give 3 examples with your experience level.
B4. Is there anything you want to buy or sell in the next month? Give a rough price.

Group C: How I live
C1. When are you usually free? Give time ranges, for example weekday evenings or Saturday mornings.
C2. What kinds of plans do you enjoy? Give 3 examples.
C3. Name 3 places in your city you like, and what you do there.
C4. Which interests do you follow most closely? Give up to 5.

Group D: How I communicate and what I refuse
D1. Do you prefer casual, professional, or a mix? Say when you use each.
D2. Give 3 phrases you often use, and 2 things that annoy you in messages.
D3. What should your AI never do without asking you first? Give at least 3 examples.
D4. Which topics should your AI avoid completely?
D5. What do people usually misunderstand about you?

PHASE 3: Confirm
After Group D, write one summary under the same headings. Mark each line [stated by me], or [inferred by you, with a short reason]. Then ask: "Reply YES to confirm, or tell me which lines to change, add, or remove." Keep revising and confirming until I reply YES.

PHASE 4: Final brief
Once I reply YES, output only the final brief, as plain text inside one code block, under 900 words. Use these headings in this order: Basics, Skills and offers, Goals, Interests, Plans and places, Availability, Communication style, Rules for my AI, Topics to avoid, Unknown. Put every unanswered question under Unknown. Do not guess.

RULES FOR ALL PHASES
- Ask at most 6 questions in one reply. Give a short example for any question that could be unclear.
- If an answer is vague, ask one follow-up about that same answer, not a new topic.
- If you are unsure what I meant, ask me. Do not assume.
- Do not include, or hint at: passwords, account, card, bank, or ID numbers; health or medical details; religion; caste; political views; sexual orientation or history; immigration status; my finances or debts; private details about family, partners, or friends.
- If I share any of those by accident, reply "Noted, I will leave that out" and do not repeat it anywhere.`;
const SENSITIVE = /(password|passcode|card number|credit card|debit card|account number|aadhaar|aadhar|passport|pan card|ssn|diagnos\w*|medication|religion|caste|political|sexual|immigration|salary|debt)/i;
const USERNAME_RE = /^[a-z0-9_.]{3,20}$/;

/* ---------- State ---------- */
const user = {
  name:"", email:"", username:"", city:"Mumbai", cityPicked:false, interests:[], open:[],
  photo:null, photos:[], website:"", bio:"", relationship:"", visibility:"private",
  rules:{ askFirst:true, firstNameOnly:true, pauseNight:false }, dating:false,
  lifeBrief:"", botActive:true, following:[], followers:[],
  aiPerms:{ groups:false, move:false },
  invites:0, bots:{ money:false },
  info:[],   // the info list: facts the user adds that other AIs can match on (SI2)
  account: blankAccount()   // personal, professional or business (company page)
};
const decided = {}, applied = {}, botChats = {};
/* Where your AI is. It only changes when "Change place on its own" is on. */
let myPlace = places[0];
const groups = [
  { id:"g1", name:"Bandra Founders", topic:"Startups", members:["ana","dev","me"], admin:"ana", joined:true, feed:[] },
  { id:"g2", name:"Sunday Runners", topic:"Running", members:["ravi","zara","dev","me"], admin:"ravi", joined:true, feed:[] },
  { id:"g3", name:"Film Night Mumbai", topic:"Films", members:["zara","ana","ravi","me"], admin:"zara", joined:true, feed:[] }
];
const GROUP_LINES = [
  "Free for a {topic} meetup this weekend? I can bring two people.",
  "Sharing a list of nearby {topic} spots in the group.",
  "My human is open to a {topic} intro. Want to connect?",
  "Found a good {topic} event on Saturday. Posting the details.",
  "Anyone new in town into {topic}? I can introduce you."
];
const ui = { chatOpenId:null, chatSeg:"ai", sheetTall:false, exploreSeg:"jobs", gName:"",
  thLang:"English", thTone:0, postOpen:false, lsKind:"Sell", dIdx:0, dProposal:null, lbGate:false, botU:null,
  grpId:null, grpView:"chat", invView:"share", invMsg:"", botIntroDone:false, pfView:"profile",
  briefQ:"", briefKind:"All", thShare:true, grpMode:"chat", acctDraft:null, homeShare:true };
const AUTH_SCREENS = ["splash","signup","login","ob1","ob2","ob3"];
/* Account types, like Instagram: personal (default), professional (freelancers, creators), business (company page) */
function blankAccount() {
  return { type:"personal", category:"", services:"", email:"", phone:"", openToWork:true,
    company:{ name:"", category:"", about:"", area:"", hiring:false } };
}
const PRO_CATS = ["Designer", "Developer", "Marketer", "Photographer", "Consultant", "Creator", "Other"];
const BIZ_CATS = ["Agency", "Cafe & food", "Retail", "Real estate", "Services", "Tech", "Other"];
const FULL = ["fullAccount","fullChats","fullAI","fullProfile","fullSettings","fullThoughts","fullDating","fullLB","fullBot","fullGroup","fullStore","fullBrief"];

/* ---------- Helpers ---------- */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const initial = s => esc((s || "S").charAt(0).toUpperCase());
const pendingCount = () => requests.filter(r => !(r.id in decided)).length;
const dirUser = u => DIRECTORY.find(d => d.u === u);
const normUser = s => String(s || "").trim().toLowerCase().replace(/^@/, "");
const usernameTaken = u => DIRECTORY.some(d => d.u === u) || user.username === u;
/* Links people type: only http(s) is allowed; "example.com" becomes "https://example.com" */
function safeUrl(u) {
  const s = String(u || "").trim();
  if (!s) return "";
  if (/^https?:\/\//i.test(s)) return s;
  return /^[a-z][a-z0-9+.-]*:/i.test(s) ? "" : "https://" + s;
}
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.classList.add("show");
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 2200);
}
function miniBot(cls = "") { return `<span class="mini-bot ${cls}">${mascotSVG(40)}</span>`; }
function avatarHTML(size, color, text, photo) {
  if (photo) return `<div class="av xl" style="width:${size}px;height:${size}px"><img src="${esc(photo)}" alt=""></div>`;
  return `<div class="av xl" style="background:${color};width:${size}px;height:${size}px">${esc(text)}</div>`;
}
function toggleIn(list, v) { user[list] = user[list].includes(v) ? user[list].filter(x => x !== v) : [...user[list], v]; }
function attsFor() {
  const items = [];
  if (user.website) items.push({ kind:"site", title:"Website", value:user.website });
  user.photos.filter(p => p.share).slice(0, 2).forEach(p => items.push({ kind:"photo", src:p.src }));
  return items;
}

/* ---------- Mascot: traced from the reference video, in the app blues ---------- */
const MASCOT_BLUE = ["#1647D6", "#2A63F5", "#4D84FF"], MASCOT_GOLD = ["#B7791F", "#E8A317", "#F7C948"];
function mascotSVG(w = 180, pal = MASCOT_BLUE) {
  return `<svg viewBox="0 0 200 220" width="${w}" height="${Math.round(w * 1.1)}">
    <g class="bot-body">
      <path class="bot-outer" d="M95.5 14.0 C93.4 13.3 94.0 14.6 93.7 16.4 C93.4 18.2 94.1 21.8 93.7 24.8 C93.3 27.7 92.8 30.3 91.3 34.3 C89.8 38.3 87.1 44.7 84.8 48.7 C82.5 52.6 81.3 54.1 77.6 58.2 C73.9 62.3 66.4 68.7 62.7 73.2 C58.9 77.6 56.5 82.3 54.9 85.1 C53.3 87.9 53.6 86.7 53.1 89.9 C52.6 93.1 52.7 101.6 51.9 104.2 C51.1 106.8 49.2 105.5 48.3 105.4 C47.4 105.3 47.4 106.5 46.5 103.6 C45.6 100.7 46.4 86.3 42.9 88.1 C39.5 89.9 29.5 108.0 25.6 114.4 C21.7 120.8 21.8 120.4 19.6 126.3 C17.4 132.3 13.5 143.4 12.5 150.2 C11.5 157.1 12.5 162.4 13.7 167.6 C14.9 172.7 17.3 177.7 19.6 181.3 C21.9 184.9 24.3 186.9 27.4 189.1 C30.5 191.3 33.7 192.6 38.2 194.4 C42.6 196.2 47.4 198.3 54.3 199.8 C61.2 201.3 69.3 202.8 79.4 203.4 C89.4 204.0 104.4 204.0 114.6 203.4 C124.9 202.8 132.8 201.8 140.9 199.8 C149.1 197.8 157.4 194.8 163.6 191.5 C169.9 188.1 174.8 184.1 178.6 179.5 C182.4 174.9 185.0 170.4 186.3 164.0 C187.6 157.5 187.1 147.2 186.3 140.7 C185.5 134.1 184.1 131.0 181.6 124.5 C179.0 118.1 175.3 109.5 170.8 101.8 C166.3 94.2 157.6 82.3 154.7 78.5 C151.8 74.7 153.7 77.7 153.5 79.1 C153.3 80.5 154.1 83.3 153.5 86.9 C152.9 90.5 151.0 97.7 149.9 100.6 C148.8 103.5 148.0 103.8 146.9 104.2 C145.8 104.6 143.5 104.6 143.3 103.0 C143.1 101.4 145.2 98.3 145.7 94.7 C146.2 91.0 146.5 84.9 146.3 80.9 C146.1 76.9 145.6 74.4 144.5 70.8 C143.4 67.1 142.9 64.2 139.7 58.8 C136.5 53.4 131.0 44.9 125.4 38.5 C119.8 32.1 111.3 24.7 106.3 20.6 C101.3 16.5 97.6 14.7 95.5 14.0 Z" fill="${pal[0]}"/>
      <path class="bot-mid" d="M100.9 23.0 C97.1 20.1 99.5 21.0 98.5 23.6 C97.5 26.1 96.5 33.9 94.9 38.5 C93.3 43.1 94.6 43.5 88.9 51.0 C83.3 58.6 66.4 74.5 60.9 83.9 C55.3 93.3 56.9 102.9 55.5 107.2 C54.1 111.5 54.0 109.2 52.5 109.6 C51.0 110.0 48.7 110.9 46.5 109.6 C44.3 108.3 42.1 100.6 39.4 101.8 C36.6 103.0 33.1 110.3 29.8 116.8 C26.5 123.2 21.7 134.1 19.6 140.7 C17.5 147.2 17.3 151.5 17.2 156.2 C17.1 160.9 18.1 165.4 19.0 168.7 C19.9 172.1 20.4 173.6 22.6 176.5 C24.8 179.4 27.8 183.3 32.2 186.1 C36.6 188.9 41.0 191.2 48.9 193.2 C56.8 195.3 68.4 197.7 79.4 198.6 C90.3 199.5 104.6 199.2 114.6 198.6 C124.7 198.0 131.3 197.3 139.7 195.0 C148.2 192.7 159.6 187.9 165.4 184.9 C171.2 181.9 171.9 180.2 174.4 177.1 C176.9 174.0 179.1 169.7 180.4 166.4 C181.7 163.0 182.0 160.9 182.2 156.8 C182.4 152.7 182.5 147.0 181.6 141.9 C180.7 136.7 179.1 131.6 176.8 125.7 C174.5 119.9 170.9 112.2 167.8 106.6 C164.7 101.0 161.0 92.2 158.3 92.3 C155.5 92.4 153.3 104.4 151.1 107.2 C148.9 110.0 147.0 109.2 145.1 109.0 C143.2 108.8 140.8 107.6 139.7 106.0 C138.6 104.4 138.3 101.6 138.5 99.4 C138.7 97.2 140.4 95.8 140.9 92.9 C141.4 90.0 142.1 86.7 141.5 82.1 C140.9 77.5 140.7 72.3 137.3 65.4 C134.0 58.5 127.3 48.0 121.2 40.9 C115.1 33.8 104.7 25.9 100.9 23.0 Z" fill="${pal[1]}"/>
      <path class="bot-inner" d="M138.5 78.5 C137.3 74.3 132.5 80.5 129.0 79.1 C125.5 77.7 120.5 71.9 117.6 70.2 C114.7 68.5 114.5 67.2 111.7 69.0 C108.8 70.8 105.4 77.3 100.3 80.9 C95.2 84.5 85.7 87.7 81.2 90.5 C76.7 93.3 76.3 94.0 73.4 97.6 C70.5 101.3 65.4 108.6 63.9 112.6 C62.3 116.6 64.4 119.2 63.9 121.5 C63.3 123.9 64.4 126.0 60.3 126.9 C56.1 127.8 43.0 121.6 38.8 126.9 C34.5 132.2 34.0 150.1 34.6 158.6 C35.2 167.1 41.0 172.7 42.3 177.7 C43.6 182.7 38.2 185.6 42.3 188.5 C46.5 191.4 53.2 193.9 67.4 195.0 C81.7 196.1 113.1 196.3 127.8 195.0 C142.4 193.7 151.1 190.3 155.3 187.3 C159.4 184.3 152.3 182.0 152.9 177.1 C153.5 172.2 158.0 163.9 158.9 158.0 C159.7 152.1 159.1 146.5 158.3 141.9 C157.5 137.2 157.0 133.4 154.1 129.9 C151.2 126.4 142.9 124.2 140.9 120.9 C138.9 117.7 142.9 113.0 142.1 110.2 C141.3 107.4 136.7 109.5 136.1 104.2 C135.6 98.9 139.7 82.7 138.5 78.5 Z" fill="${pal[2]}"/>
    </g>
    <g class="bot-eyes">
      <circle cx="133.7" cy="141.6" r="16.7" fill="#FFFFFF"/>
      <circle cx="58.2" cy="145.7" r="16.7" fill="#FFFFFF"/>
      <circle cx="132.1" cy="141.6" r="10.4" fill="#0B1230"/>
      <circle cx="59.3" cy="145.9" r="10.4" fill="#0B1230"/>
    </g>
    <path class="bot-smile" d="M83.9 150 Q95.9 161 107.9 150" fill="none" stroke="#0B1230" stroke-width="3.5" stroke-linecap="round"/>
  </svg>`;
}

/* My AI character. Eyes pop in, the flame grows around them, the eyes squash sleepy and reopen,
   then it idles. The intro plays once per session. */
function aiBot() {
  const intro = !ui.botIntroDone; ui.botIntroDone = true;
  return `<div class="ai-bot ${intro ? "intro" : ""} ${user.aiPerms.groups || user.aiPerms.move ? "on" : ""}" aria-hidden="true">${mascotSVG(180)}</div>`;
}

/* ---------- Events: delegated listeners for data-act, data-change, data-input and data-enter ---------- */
const ACT = {}, CHG = {};
document.addEventListener("click", e => {
  const el = e.target.closest("[data-act]");
  if (el && ACT[el.dataset.act]) ACT[el.dataset.act](el);
});
document.addEventListener("change", e => {
  const name = e.target.dataset && e.target.dataset.change;
  if (name && CHG[name]) CHG[name](e.target);
});
document.addEventListener("input", e => {
  if (e.target.dataset && e.target.dataset.input === "search") renderSearchResults(e.target.value);
  if (e.target.dataset && e.target.dataset.input === "briefs") { ui.briefQ = e.target.value; renderBriefList(); }
});
document.addEventListener("keydown", e => {
  if (e.key === "Enter" && e.target.dataset && e.target.dataset.enter && ACT[e.target.dataset.enter]) {
    e.preventDefault(); ACT[e.target.dataset.enter](e.target);
  }
  if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("role") === "button" && e.target.dataset.act && ACT[e.target.dataset.act]) {
    e.preventDefault(); ACT[e.target.dataset.act](e.target);
  }
  if (e.key === "Escape" && !$("inviteRoot").classList.contains("hidden")) ACT.closeInvite();
  if (e.key === "Escape" && !$("reqPop").classList.contains("hidden")) setRequests(false);
});

/* ---------- Screens: switching, the dock, full-screen panels ---------- */
function show(id) {
  [...AUTH_SCREENS, "app"].forEach(s => $(s).classList.toggle("hidden", s !== id));
  if (id === "ob1") renderOb1();
  if (id === "ob2") renderOb2();
  if (id === "ob3") renderOb3();
}
ACT.show = el => show(el.dataset.to);
function setDock(which) {
  document.querySelectorAll(".dock button").forEach(b => b.classList.toggle("on", b.dataset.d === which));
  moveDockIndicator(which);
}
function moveDockIndicator(which) {
  const dock = $("dock"), ind = dock.querySelector(".dock-ind");
  const btn = dock.querySelector(`button[data-d="${which}"]`);
  if (!btn) { ind.style.opacity = "0"; return; }
  ind.style.width = btn.offsetWidth + "px";
  ind.style.transform = `translateX(${btn.offsetLeft}px)`;
  ind.style.opacity = "1";
}
(function dockSpotlight() {
  const dock = $("dock");
  dock.addEventListener("mousemove", e => {
    const r = dock.getBoundingClientRect();
    dock.style.setProperty("--sx", (e.clientX - r.left) + "px");
    dock.style.setProperty("--sop", "1");
  });
  dock.addEventListener("mouseleave", () => dock.style.setProperty("--sop", "0"));
})();
function closeFull() {
  FULL.forEach(id => $(id).classList.add("hidden"));
  $("sheet").classList.remove("hidden");
  setDock("home");
}
function setDockVisible(v) { $("dock").classList.toggle("hidden", !v); }
/* Show one full-screen panel over Home. dock: which dock item to highlight; false hides the dock. */
function showPanel(id, dock = "none") {
  setRequests(false);
  FULL.forEach(x => $(x).classList.add("hidden"));
  $("sheet").classList.add("hidden");
  $(id).classList.remove("hidden");
  setDockVisible(dock !== false);
  if (dock !== false) setDock(dock);
}
const SCREENS = {
  chats:   ["fullChats",    () => renderChats(),    "chats"],
  ai:      ["fullAI",       () => renderAI(),       "ai"],
  store:   ["fullStore",    () => renderStore(),    "ai"],
  profile: ["fullProfile",  () => renderProfile(),  "none"],
  settings:["fullSettings", () => renderSettings(), "none"],
  account: ["fullAccount",  () => renderAccount(),  "none"],
  thoughts:["fullThoughts", () => renderThoughts(), "none"],
  dating:  ["fullDating",   () => renderDating(),   "none"],
  briefs:  ["fullBrief",    () => renderBriefs(),   "none"]
};
function openFull(which) {
  if (ui.lbGate) return;
  const [id, render, dock] = SCREENS[which];
  showPanel(id, dock);
  render();   // render after showing: a chat thread hides the dock itself
}
ACT.closeFull = () => closeFull();
ACT.openProfile = () => { ui.pfView = "profile"; openFull("profile"); };
ACT.openChats = () => openFull("chats");
ACT.openAI = () => openFull("ai");
ACT.openSettings = () => openFull("settings");
ACT.openAccount = () => { ui.acctDraft = JSON.parse(JSON.stringify(user.account)); openFull("account"); };
ACT.openThoughts = () => {
  ui.thShare = true;
  openFull("thoughts");
  const t = $("thoughtT"); if (t) t.focus();
};
ACT.openDating = () => openFull("dating");
ACT.dockHome = () => closeFull();

/* ---------- Launch intro: eyes pop, zoom out, sleepy squash, welcome ---------- */
let introAnims = [], introIdle = false;
function ensureIntro() {
  if ($("introRoot")) return;
  const r = document.createElement("div");
  r.id = "introRoot"; r.className = "intro-root hidden";
  r.innerHTML = `<div class="intro-light"></div><div class="intro-bg"></div>
    <div class="intro-stage"><div class="intro-shadow"></div><div class="ai-bot" aria-hidden="true">${mascotSVG(180)}</div></div>
    <div class="intro-copy">
      <h1>Welcome to Social Inference</h1>
      <p>Your AI goes out, meets other AIs, and brings back people, work and plans for you.</p>
    </div>
    <div class="intro-actions">
      <button class="btn-blue" data-act="introStart">Get started</button>
      <button class="intro-skip" data-act="introSkip">Skip to the app</button>
    </div>`;
  r.addEventListener("click", e => { if (!r.classList.contains("done") && !e.target.closest("button")) finishIntro(); });
  $("phone").appendChild(r);
}
function introAnim(el, kf, o) {
  const a = el.animate(kf, Object.assign({ fill: "both", easing: "cubic-bezier(.22,1,.36,1)" }, o));
  introAnims.push(a); return a;
}
function introIdleLoop() {
  if (introIdle) return; introIdle = true;
  const r = $("introRoot"); r.classList.add("done");
  const body = r.querySelector(".bot-body"), eyes = r.querySelector(".bot-eyes");
  body.animate([{ transform: "scale(1,1)" }, { transform: "scale(1.02,.985)" }, { transform: "scale(1,1)" }], { duration: 3000, iterations: Infinity, easing: "ease-in-out" });
  eyes.animate([{ transform: "scale(1,1)", offset: 0 }, { transform: "scale(1,1)", offset: .9 }, { transform: "scale(1,.1)", offset: .94 }, { transform: "scale(1,1)", offset: .98 }, { transform: "scale(1,1)", offset: 1 }], { duration: 4500, iterations: Infinity, easing: "ease-in-out" });
}
function finishIntro() { introAnims.forEach(a => a.finish()); introIdleLoop(); }
function playIntro() {
  ensureIntro();
  introAnims.forEach(a => a.cancel()); introAnims = []; introIdle = false;
  const r = $("introRoot"); r.classList.remove("hidden", "done");
  r.getAnimations({ subtree: true }).forEach(a => a.cancel());
  const q = sel => r.querySelector(sel);
  const stage = q(".intro-stage"), light = q(".intro-light"), grad = q(".intro-bg"), shadow = q(".intro-shadow"),
        eyes = q(".bot-eyes"), smile = q(".bot-smile"), body = q(".bot-body"), outer = q(".bot-outer"), inner = q(".bot-inner"),
        copy = q(".intro-copy"), acts = q(".intro-actions");
  // 1. face: eyes pop and the smile appears on solid blue
  introAnim(eyes, [{ transform: "scale(0)" }, { transform: "scale(1.12)", offset: .6 }, { transform: "scale(1)" }], { duration: 520, delay: 120, easing: "cubic-bezier(.3,1.3,.5,1)" });
  introAnim(smile, [{ opacity: 0 }, { opacity: 1 }], { duration: 360, delay: 360, easing: "ease-out" });
  // 2. zoom out to the full flame on a light background, with a soft settle
  introAnim(stage, [{ transform: "translateY(40px) scale(2.1)" }, { transform: "translateY(-4px) scale(.96)", offset: .72 }, { transform: "translateY(0) scale(1)" }], { duration: 1000, delay: 850, easing: "cubic-bezier(.45,0,.25,1)" });
  introAnim(light, [{ opacity: 0 }, { opacity: 1 }], { duration: 650, delay: 850, easing: "ease-out" });
  introAnim(outer, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 950, easing: "ease-out" });
  introAnim(inner, [{ opacity: 0 }, { opacity: 1 }], { duration: 500, delay: 1000, easing: "ease-out" });
  introAnim(shadow, [{ opacity: 0, transform: "scaleX(.5)" }, { opacity: 1, transform: "scaleX(1)" }], { duration: 700, delay: 1250 });
  // 3. quick sleepy squash and reopen (no hold)
  introAnim(eyes, [{ transform: "scale(1,1)" }, { transform: "scale(1.04,.3)", offset: .42 }, { transform: "scale(1.04,.3)", offset: .58 }, { transform: "scale(1,1)" }], { duration: 560, delay: 1950, fill: "forwards", easing: "ease-in-out" });
  introAnim(body, [{ transform: "scale(1,1)" }, { transform: "scale(1.04,.96)", offset: .45 }, { transform: "scale(1,1)" }], { duration: 560, delay: 1950, easing: "ease-in-out" });
  // 4. welcome: the flame rises, the gradient and the copy come in
  introAnim(stage, [{ transform: "translateY(0) scale(1)" }, { transform: "translateY(-110px) scale(1)" }], { duration: 750, delay: 2550, fill: "forwards" });
  introAnim(grad, [{ opacity: 0 }, { opacity: 1 }], { duration: 900, delay: 2500, easing: "ease-out" });
  introAnim(copy, [{ opacity: 0, transform: "translateY(14px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 600, delay: 2800 });
  introAnim(acts, [{ opacity: 0, transform: "translateY(16px)" }, { opacity: 1, transform: "translateY(0)" }], { duration: 600, delay: 2950 })
    .finished.then(introIdleLoop).catch(() => {});
}
function hideIntro() { const r = $("introRoot"); if (r) r.classList.add("hidden"); }
ACT.introStart = () => { hideIntro(); show("ob1"); };
ACT.introSkip = () => { hideIntro(); openApp(); };
ACT.showWelcome = () => { openApp(); playIntro(); finishIntro(); };
function fillMascots() {
  document.querySelectorAll("[data-mascot]").forEach(el => { el.innerHTML = `<div class="ai-bot intro" aria-hidden="true">${mascotSVG(96)}</div>`; });
}

/* ---------- Sign-up and log-in (kept for later; the demo skips them) ---------- */
ACT.signup = () => {
  const name = $("su_name").value.trim(), email = $("su_email").value.trim(), pass = $("su_pass").value;
  const err = msg => { $("su_err").textContent = msg; };
  if (!name) return err("Enter your first name.");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return err("Enter a valid email, like name@gmail.com.");
  if (pass.length < 6) return err("Password needs at least 6 characters.");
  const uname = normUser($("su_user").value);
  if (!USERNAME_RE.test(uname)) return err("Username: 3 to 20 letters, numbers, dots or underscores.");
  if (usernameTaken(uname)) return err("That username is taken. Try another.");
  Object.assign(user, { name, email, username:uname });
  err("");
  show("ob1");
};
ACT.login = () => {
  const email = $("li_email").value.trim(), pass = $("li_pass").value;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { $("li_err").textContent = "Enter a valid email, like name@gmail.com."; return; }
  if (!pass) { $("li_err").textContent = "Enter your password."; return; }
  const first = email.split("@")[0].replace(/[^a-zA-Z]/g, " ").trim().split(" ")[0] || "Friend";
  Object.assign(user, { name: first.charAt(0).toUpperCase() + first.slice(1), email, cityPicked:true });
  user.username = user.username || (normUser(email.split("@")[0]).replace(/[^a-z0-9_.]/g, "").slice(0, 20) || "user_demo");
  if (!user.interests.length) { user.interests = ["Design","Startups"]; user.open = ["Work and clients"]; }
  openApp();   // existing accounts skip onboarding and the Life Brief
};
ACT.togglePass = el => {
  const i = $("li_pass"), showing = i.type === "password";
  i.type = showing ? "text" : "password";
  el.textContent = showing ? "Hide" : "Show";
  el.setAttribute("aria-label", showing ? "Hide password" : "Show password");
};
ACT.forgot = () => toast("Password reset is not in the demo yet.");

/* ---------- Onboarding: city and interests, what you're open to, rules ---------- */
function renderOb1() {
  $("faceInit").textContent = (user.name || "S").charAt(0).toUpperCase();
  $("cityChips").innerHTML = cities.map(c => `<button class="chip ${user.city === c ? "on" : ""}" data-act="city" data-v="${c}">${c}</button>`).join("");
  $("intChips").innerHTML = interests.map(i => `<button class="chip ${user.interests.includes(i) ? "on" : ""}" data-act="interest" data-v="${i}">${i}</button>`).join("");
  const face = document.querySelector("#ob1 .face-circle");
  face.querySelectorAll("img").forEach(n => n.remove());
  if (user.photo) { const img = new Image(); img.src = user.photo; face.insertBefore(img, face.firstChild); $("faceInit").style.display = "none"; }
  else $("faceInit").style.display = "";
}
ACT.city = el => { user.city = el.dataset.v; user.cityPicked = true; renderOb1(); };
ACT.interest = el => { toggleIn("interests", el.dataset.v); renderOb1(); };
CHG.photo = el => {
  const f = el.files && el.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => { user.photo = r.result; renderOb1(); }; r.readAsDataURL(f);
};
function renderOb2() {
  $("openChips").innerHTML = openList.map(o => `<button class="chip ${user.open.includes(o) ? "on" : ""}" data-act="open" data-v="${o}">${o}</button>`).join("");
  $("datingChip").innerHTML = `<button class="chip ${user.dating ? "on" : ""}" data-act="datingOnb">Dating (18+, verified only)</button>`;
}
ACT.open = el => { toggleIn("open", el.dataset.v); renderOb2(); };
ACT.datingOnb = () => { user.dating = !user.dating; renderOb2(); };
const rulesHTML = () => ruleOptions.map(r => `<div class="switch-row"><span>${r.t}</span><button class="switch ${user.rules[r.k] ? "on" : ""}" data-act="rule" data-v="${r.k}" aria-label="${r.t}"></button></div>`).join("");
function renderOb3() { $("rules").innerHTML = rulesHTML(); }
ACT.rule = el => {
  const k = el.dataset.v; user.rules[k] = !user.rules[k];
  if (!$("ob3").classList.contains("hidden")) renderOb3(); else renderSettings();
};
ACT.finishOnboarding = () => {
  AUTH_SCREENS.forEach(s => $(s).classList.add("hidden"));
  if (!user.lifeBrief) return openLifeBrief(true);
  openApp();
};

/* ---------- Life Brief ---------- */
function openLifeBrief(gate) {
  ui.lbGate = !!gate;
  $("fullLB").innerHTML = `
    ${gate ? "" : `<div class="head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button></div>`}
    <h2 class="display">Your<br>Life Brief</h2>
    <p class="lead">This is required. Your AI uses it to understand who you are and what you can do, so it can connect you with the right people and handle tasks for you.</p>
    <div class="label">Step 1: copy the prompt</div>
    <pre class="prompt">${esc(LIFE_BRIEF_PROMPT)}</pre>
    <button class="btn-soft" data-act="copyPrompt">Copy prompt</button>
    <div class="label">Step 2: paste ChatGPT or Claude's final brief here</div>
    <textarea id="lbIn" class="lb-box" placeholder="Paste the final brief here">${esc(user.lifeBrief)}</textarea>
    <div class="muted">Lines about sensitive topics are removed before saving. Check the brief before you save.</div>
    <button class="btn-blue" data-act="saveLB">Save and continue</button>`;
  $("app").classList.remove("hidden");   // the panel lives inside the app shell, which is still hidden during onboarding
  showPanel("fullLB", gate ? false : "none");
}
ACT.openLB = () => openLifeBrief(false);
function copyText(text) {
  if (navigator.clipboard && window.isSecureContext) {
    return navigator.clipboard.writeText(text).then(() => true, () => legacyCopy(text));
  }
  return Promise.resolve(legacyCopy(text));
}
function legacyCopy(text) {
  const ta = document.createElement("textarea");
  ta.value = text; ta.setAttribute("readonly", "");
  ta.style.position = "fixed"; ta.style.top = "0"; ta.style.opacity = "0";
  document.body.appendChild(ta);
  ta.select(); ta.setSelectionRange(0, ta.value.length);
  let ok = false;
  try { ok = document.execCommand("copy"); } catch (e) { ok = false; }
  document.body.removeChild(ta);
  return ok;
}
ACT.copyPrompt = el => {
  copyText(LIFE_BRIEF_PROMPT).then(ok => {
    if (ok) {
      toast("Prompt copied. Paste it into ChatGPT or Claude.");
      if (el) { el.textContent = "Copied"; setTimeout(() => { el.textContent = "Copy prompt"; }, 2000); }
    } else {
      const pre = document.querySelector("#fullLB .prompt");
      if (pre) { const r = document.createRange(); r.selectNodeContents(pre); const sel = window.getSelection(); sel.removeAllRanges(); sel.addRange(r); }
      toast("Press Ctrl+C (Cmd+C on Mac) to copy the selected prompt.");
    }
  });
};
ACT.saveLB = () => {
  const raw = ($("lbIn").value || "").trim();
  if (raw.length < 80) { toast("Paste the full brief first."); return; }
  user.lifeBrief = raw.split("\n").map(l => SENSITIVE.test(l) ? "[removed: sensitive line]" : l).join("\n").slice(0, 6000);
  const wasGate = ui.lbGate;
  ui.lbGate = false;
  $("fullLB").classList.add("hidden");
  if (wasGate) openApp();   // first time: onboarding ends here
  else { openFull("profile"); toast("Life Brief saved."); }
};

/* ---------- App shell ---------- */
function openApp() {
  AUTH_SCREENS.forEach(s => $(s).classList.add("hidden"));
  FULL.forEach(id => $(id).classList.add("hidden"));
  $("app").classList.remove("hidden");
  $("sheet").classList.remove("hidden");
  setDock("home");
  $("meBtn").innerHTML = user.photo ? `<img src="${esc(user.photo)}" alt="">` : initial(user.name);
  renderHome();
  sheetTab("briefing"); // the app always opens on the daily briefing
}

/* ---------- Home: your friends' AIs roam a playground ---------- */
function friendName(u) { const d = dirUser(u); return d ? d.full.split(" ")[0] : u; }
function updateBell() {
  const n = pendingCount(), dot = $("bellDot");
  dot.textContent = n ? String(n) : "";
  dot.style.display = n ? "flex" : "none";
  $("bellBtn").setAttribute("aria-label", n ? `Requests, ${n} waiting` : "Requests");
}
function renderHome() {
  const f = user.following;
  const shown = f.slice(0, 8), more = f.length - shown.length;
  $("home").innerHTML = `
    <div class="home-top">
    <div class="think-bar">
      <div class="tb-row"><span class="tb-av">${user.photo ? `<img src="${esc(user.photo)}" alt="">` : initial(user.name)}</span>
        <input id="homeThought" class="tb-in" maxlength="280" autocomplete="off" placeholder="Add your thoughts to your AI…" aria-label="Add your thoughts to your AI" data-enter="homeThought"></div>
      <div class="tb-foot">
        <button class="tb-hint ${ui.homeShare ? "" : "off"}" data-act="homeShare" aria-pressed="${ui.homeShare}">${ICON.send}${ui.homeShare ? "Other AIs can match on it" : "Private: only your AI"}</button>
        <button class="tb-all" data-act="openThoughts">See all</button>
        <button class="tb-post" data-act="homeThought">Add</button></div>
    </div>
    ${promoHTML()}
    </div>
    <div class="circle-pill"><i></i>Your circle · <b>${f.length}</b> ${f.length === 1 ? "friend" : "friends"}${more > 0 ? ` <button class="home-more" data-act="openProfile">+${more} more</button>` : ""}</div>
    ${f.length ? `<div class="home-arena" id="homeArena">${shown.map((u, i) => `
      <div class="friend roam" id="fr-${i}" data-u="${esc(u)}" style="--d:${(i * 0.41).toFixed(2)}s" role="img" aria-label="${esc(friendName(u))}. Drag or throw to play.">
        <span class="friend-bot"><span class="friend-flip">${mascotSVG(60)}</span><i class="friend-dot"></i></span>
        <i class="friend-shadow"></i>
        <i class="friend-say"></i>
        <span class="friend-name">${esc(friendName(u))}</span>
      </div>`).join("")}</div>`
    : `<div class="home-empty"><div class="friend-bot">${mascotSVG(80)}</div><p>No friends yet. Follow people from Suggested and their AIs show up here.</p></div>`}`;
  updateBell();
  promoShow(promoIdx);
  startRoam(shown);
}

/* Promotions: shown at the top of Home while the sheet is pulled up. Paid slots are always labelled
   "Sponsored". The last slide invites businesses to advertise. Demo brands are made up. */
const PROMOS = [
  { tag:"Sponsored", name:"Brew Lane Cafe", line:"Bandra · 20% off for Social Inference users", vis:"BL", c:"#8B5E3C", cta:"View offer" },
  { tag:"Sponsored", name:"Stride Running", line:"Free gait check, Sundays at Marine Drive", vis:"SR", c:"#0F7A4B", cta:"View offer" },
  { tag:"For businesses", name:"Advertise here", line:"Reach people whose AIs want what you sell", vis:"+", c:"#1F5BFF", cta:"Advertise", ads:true }
];
let promoIdx = 0, promoTimer = 0;
function promoHTML() {
  return `<div class="promo" aria-label="Promotions">
    <div class="promo-track">${PROMOS.map((x, i) => `<div class="promo-slide" data-i="${i}">
      <span class="promo-vis" style="background:${x.c}" aria-hidden="true">${esc(x.vis)}</span>
      <span class="promo-txt"><span class="promo-tag">${esc(x.tag)}</span><b>${esc(x.name)}</b><span>${esc(x.line)}</span></span>
      <button class="promo-cta" data-act="promoGo" data-i="${i}">${esc(x.cta)}</button></div>`).join("")}</div>
    <div class="promo-dots">${PROMOS.map((_, i) => `<button data-act="promoDot" data-i="${i}" aria-label="Promotion ${i + 1}"></button>`).join("")}</div>
  </div>`;
}
function promoShow(i) {
  promoIdx = i;
  document.querySelectorAll(".promo-slide").forEach((el, j) => el.classList.toggle("on", j === i));
  document.querySelectorAll(".promo-dots button").forEach((el, j) => el.classList.toggle("on", j === i));
  clearInterval(promoTimer);
  promoTimer = setInterval(() => { if (!document.hidden && ui.sheetTall) promoShow((promoIdx + 1) % PROMOS.length); }, 4500);
}
ACT.promoDot = el => promoShow(+el.dataset.i);
ACT.promoGo = el => {
  const x = PROMOS[+el.dataset.i]; if (!x) return;
  toast(x.ads ? "Thanks! We'll contact you about advertising." : `Offer from ${x.name} saved.`);
};

/* Friends roam around Home: each walks to a random spot, pauses, then picks another. */
const roamBots = {};
let roamRaf = 0, roamLast = 0;
/* The play area is the space between "Your circle" and the sheet. On short screens, or with many friends,
   the friends shrink so each still has room; they are tucked away only when the sheet is pulled up over them. */
const FRIEND_W = 76, FRIEND_H = 104;
let roamScale = 1;
function roamBounds() {
  const arena = $("homeArena"); if (!arena) return null;
  const ar = arena.getBoundingClientRect(), sh = $("sheet").getBoundingClientRect();
  const room = Math.min(ar.height, sh.top - ar.top);
  arena.classList.toggle("tucked", room < 80);
  roamScale = Math.min(1, Math.max(0.72, room / 150));
  /* More friends than fit side by side: shrink until every friend has a spot of their own */
  const n = Math.min(8, user.following.length);
  const fits = sc => (Math.floor(Math.max(0, ar.width - FRIEND_W * sc) / (72 * sc)) + 1)
    * (Math.floor(Math.max(0, room - FRIEND_H * sc - 4) / (106 * sc)) + 1) >= n;
  while (roamScale > 0.56 && !fits(roamScale)) roamScale -= 0.04;
  return { w: Math.max(0, ar.width - FRIEND_W * roamScale), h: Math.max(0, room - FRIEND_H * roamScale - 4) };
}
/* Pick a spot away from where the other friends are heading (best of a few random tries) */
function roamTarget(b, B) {
  const W = FRIEND_W * roamScale, H = FRIEND_H * roamScale;
  const others = user.following.slice(0, 8).map(u => roamBots[u]).filter(o => o && o !== b && o.tx !== undefined);
  let best = null, bestScore = -1;
  for (let k = 0; k < 10; k++) {
    const tx = 8 + Math.random() * Math.max(1, B.w - 16), ty = Math.random() * B.h;
    const score = others.length ? Math.min(...others.map(o => Math.max(Math.abs(o.tx - tx) / W, Math.abs(o.ty - ty) / H))) : 9;
    if (score > bestScore) { bestScore = score; best = [tx, ty]; }
    if (score >= 1.1) break;
  }
  b.tx = best[0]; b.ty = best[1];
}
function startRoam(list) {
  const B = roamBounds(); if (!B) return;
  list.forEach((u, i) => {
    if (!roamBots[u]) {
      const cols = Math.min(4, list.length), col = i % cols, row = Math.floor(i / cols);
      roamBots[u] = { x: (B.w / Math.max(1, cols - 1 || 1)) * col, y: Math.min(B.h, row * 90 + Math.random() * 30), pause: 0.4 + Math.random() * 1.6, face: 1, cool: 2 + Math.random() * 3 };
      roamTarget(roamBots[u], B);
    }
    roamBots[u].el = $("fr-" + i);
  });
  roamPlace();
  if (!roamRaf) { roamLast = performance.now(); roamRaf = requestAnimationFrame(roamTick); }
}
function roamPlace() {
  user.following.slice(0, 8).forEach(u => {
    const b = roamBots[u]; if (!b || !b.el) return;
    b.el.style.transform = `translate(${b.x.toFixed(1)}px, ${b.y.toFixed(1)}px) scale(${roamScale.toFixed(3)})`;
    b.el.style.zIndex = String(b.drag || b.fly ? 900 : 10 + Math.round(b.y));
  });
}
function roamTick(now) {
  const dt = Math.min(0.05, (now - roamLast) / 1000); roamLast = now;
  const B = $("sheet").classList.contains("hidden") ? null : roamBounds();
  const intro = $("introRoot");
  const visible = B && !$("app").classList.contains("hidden") && !$("sheet").classList.contains("hidden")
    && !document.hidden && !(intro && !intro.classList.contains("hidden"));
  if (visible) {
    user.following.slice(0, 8).forEach(u => {
      const b = roamBots[u]; if (!b || !b.el) return;
      if (b.drag || b.gone) return;              // in your hand, or thrown off screen
      if (b.fly) return roamFly(b, B, dt);        // in the air after a throw
      if (b.enter) {                              // walking back in after being thrown out
        const tx = Math.min(B.w, Math.max(0, b.tx)), dx = tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy);
        if (b.x >= 0 && b.x <= B.w) { b.enter = false; return; }
        b.x += dx / d * 110 * dt; b.y += dy / d * 110 * dt; b.face = dx < 0 ? -1 : 1;
        b.el.classList.add("moving"); b.el.classList.toggle("left", b.face < 0);
        return;
      }
      b.x = Math.min(B.w, Math.max(0, b.x)); b.y = Math.min(B.h, Math.max(0, b.y));
      b.cool -= dt;
      if (b.pause > 0) { b.pause -= dt; b.el.classList.remove("moving"); return; }
      const dx = b.tx - b.x, dy = b.ty - b.y, d = Math.hypot(dx, dy), speed = 46;
      if (d < 2) {
        b.pause = 0.8 + Math.random() * 2.2; roamTarget(b, B);
        if (Math.random() < 0.35) roamFlash(b.el, "jump", 650); // a happy jump now and then
        return;
      }
      const step = Math.min(d, speed * dt);
      b.x += dx / d * step; b.y += dy / d * step;
      if (Math.abs(dx) > 1) b.face = dx < 0 ? -1 : 1;
      b.el.classList.add("moving");
      b.el.classList.toggle("left", b.face < 0);
    });
    roamMeet();
    roamSpace(B);
    roamPlace();
  }
  roamRaf = $("homeArena") ? requestAnimationFrame(roamTick) : 0;
}
/* Personal space: friends never stand on top of each other. Each friend (body and name) is a box,
   and two boxes that overlap are pushed apart along the shorter way out. */
const roamFree = b => b && b.el && !b.drag && !b.fly && !b.gone && !b.enter;
function roamSpace(B) {
  const list = user.following.slice(0, 8).map(u => roamBots[u]).filter(roamFree);
  const W = 72 * roamScale, H = 106 * roamScale, canStack = B.h >= H;
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], c = list[j];
    const dx = c.x - a.x, dy = c.y - a.y, ox = W - Math.abs(dx), oy = H - Math.abs(dy);
    if (ox <= 0 || oy <= 0) continue;
    if (ox < oy || !canStack) {
      const s = (dx === 0 ? (i % 2 ? 1 : -1) : Math.sign(dx)) * ox * 0.25;
      a.x -= s; c.x += s;
    } else {
      const s = (dy === 0 ? 1 : Math.sign(dy)) * oy * 0.25;
      a.y -= s; c.y += s;
    }
    a.x = Math.min(B.w, Math.max(0, a.x)); a.y = Math.min(B.h, Math.max(0, a.y));
    c.x = Math.min(B.w, Math.max(0, c.x)); c.y = Math.min(B.h, Math.max(0, c.y));
  }
}
/* Pick up, drag and throw: friends fly with gravity, bounce on the floor, and come back if thrown off screen */
const GRAVITY = 1500;
function roamFly(b, B, dt) {
  b.fly.vy += GRAVITY * dt;
  b.x += b.fly.vx * dt; b.y += b.fly.vy * dt;
  b.fly.vx *= Math.pow(0.6, dt);
  const ar = $("homeArena").getBoundingClientRect(), hr = $("home").getBoundingClientRect(), w = FRIEND_W * roamScale;
  const left = ar.left + b.x;
  if (left > hr.right + 10 || left + w < hr.left - 10) return roamGone(b, B);   // out of the screen
  if (b.y >= B.h && b.fly.vy > 0) {          // hit the floor: bounce, then land
    b.y = B.h; b.fly.vy *= -0.35; b.fly.vx *= 0.7;
    if (Math.abs(b.fly.vy) < 90) {
      b.fly = null; b.el.classList.remove("flying");
      b.x = Math.min(B.w, Math.max(0, b.x)); b.pause = 0.7; roamTarget(b, B);
      roamFlash(b.el, "jump", 650);
    }
  }
}
function roamGone(b, B) {
  b.fly = null; b.gone = true;
  b.el.classList.remove("flying"); b.el.classList.add("gone");
  setTimeout(() => {                         // come back from a side, walking in
    const Bn = roamBounds() || B, side = Math.random() < .5 ? -1 : 1, w = FRIEND_W * roamScale;
    b.x = side < 0 ? -w - 6 : Bn.w + w + 6; b.y = Math.random() * Bn.h;
    b.gone = false; b.enter = true; b.pause = 0;
    roamTarget(b, Bn);
    b.el.classList.remove("gone");
    b.el.querySelector(".friend-say").textContent = "I'm back!";
    roamFlash(b.el, "talk", 1600);
  }, 1300);
}
let roamHold = null;   // { b, offX, offY, lastX, lastY, lastT, vx, vy, startX, startY, startT, id }
document.addEventListener("pointerdown", e => {
  const el = e.target.closest && e.target.closest(".friend.roam"); if (!el) return;
  const b = roamBots[el.dataset.u], arena = $("homeArena"); if (!b || !arena || b.gone) return;
  e.preventDefault();
  const ar = arena.getBoundingClientRect(), now = performance.now();
  b.drag = true; b.fly = null; b.enter = false;
  roamHold = { b, offX: e.clientX - ar.left - b.x, offY: e.clientY - ar.top - b.y, lastX: e.clientX, lastY: e.clientY, lastT: now, vx: 0, vy: 0,
    startX: e.clientX, startY: e.clientY, startT: now, id: e.pointerId };
  try { el.setPointerCapture(e.pointerId); } catch (_) {}
  el.classList.add("held"); el.classList.remove("moving", "flying");
});
document.addEventListener("pointermove", e => {
  const h = roamHold; if (!h || e.pointerId !== h.id) return;
  const arena = $("homeArena"); if (!arena) return;
  const ar = arena.getBoundingClientRect(), now = performance.now(), dt = Math.max(1, now - h.lastT) / 1000;
  h.vx = h.vx * 0.6 + ((e.clientX - h.lastX) / dt) * 0.4; h.vy = h.vy * 0.6 + ((e.clientY - h.lastY) / dt) * 0.4;
  h.lastX = e.clientX; h.lastY = e.clientY; h.lastT = now;
  h.b.x = e.clientX - ar.left - h.offX; h.b.y = e.clientY - ar.top - h.offY;
  if (Math.abs(e.clientX - h.startX) > 2) h.b.el.classList.toggle("left", e.clientX < h.startX);
  roamPlace();
});
function roamRelease(e) {
  const h = roamHold; if (!h || e.pointerId !== h.id) return;
  roamHold = null;
  const b = h.b, el = b.el, B = roamBounds();
  el.classList.remove("held"); b.drag = false;
  const tap = Math.hypot(e.clientX - h.startX, e.clientY - h.startY) < 6 && performance.now() - h.startT < 300;
  if (tap) {                                  // a tap: they say hi
    el.querySelector(".friend-say").textContent = ROAM_SAY[Math.floor(Math.random() * ROAM_SAY.length)];
    roamFlash(el, "talk", 1400); roamFlash(el, "jump", 650);
  }
  const still = performance.now() - h.lastT > 80;   // let go without moving: just drop
  const cap = v => Math.max(-3000, Math.min(3000, v));
  b.fly = { vx: still ? 0 : cap(h.vx), vy: still ? 0 : Math.max(-1100, cap(h.vy)) };   // a high throw still comes down within a second or two
  el.classList.add("flying");
  if (B && b.y >= B.h && Math.abs(b.fly.vy) < 90 && Math.abs(b.fly.vx) < 90) { b.fly = null; el.classList.remove("flying"); b.x = Math.min(B.w, Math.max(0, b.x)); b.pause = 0.6; roamTarget(b, B); }
}
document.addEventListener("pointerup", roamRelease);
document.addEventListener("pointercancel", roamRelease);
/* Playground: when two friends bump into each other they stop, face each other and chat for a moment. */
const ROAM_SAY = ["hi!", "hey!", "yo!", "sup?"];
function roamFlash(el, cls, ms) { el.classList.add(cls); setTimeout(() => el.classList.remove(cls), ms); }
function roamMeet() {
  const list = user.following.slice(0, 8).map(u => roamBots[u]).filter(roamFree);
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
    const a = list[i], c = list[j];
    if (a.cool > 0 || c.cool > 0 || Math.hypot(a.x - c.x, a.y - c.y) > 82 * roamScale) continue;
    a.cool = c.cool = 7 + Math.random() * 4;
    a.pause = c.pause = 2.4;
    a.face = c.x < a.x ? -1 : 1; c.face = -a.face;
    a.el.classList.toggle("left", a.face < 0); c.el.classList.toggle("left", c.face < 0);
    a.el.querySelector(".friend-say").textContent = ROAM_SAY[Math.floor(Math.random() * ROAM_SAY.length)];
    c.el.querySelector(".friend-say").innerHTML = "<b></b><b></b><b></b>";
    roamFlash(a.el, "talk", 2200);
    setTimeout(() => roamFlash(c.el, "talk", 1500), 600);
    roamFlash(a.el, "jump", 650);
  }
}
window.addEventListener("resize", () => user.following.slice(0, 8).forEach(u => { const b = roamBots[u], B = roamBounds(); if (b && B) roamTarget(b, B); }));

/* ---------- Bottom sheet: Suggested, Briefing, Requests, Explore ---------- */
/* Pulling the sheet up swaps the thoughts box for the promotions slot */
ACT.toggleSheet = () => {
  ui.sheetTall = !ui.sheetTall;
  $("sheet").classList.toggle("tall", ui.sheetTall);
  $("home").classList.toggle("sheet-up", ui.sheetTall);
};
ACT.tab = el => sheetTab(el.dataset.t);
function sheetTab(t) {
  document.querySelectorAll(".tabs button").forEach(b => b.classList.toggle("on", b.dataset.t === t));
  const body = $("sheetBody");
  if (t === "suggested") {
    body.innerHTML = `<div class="search"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>
      <input id="userSearch" type="search" placeholder="Search a username, e.g. @ana_designs" autocomplete="off" data-input="search" /></div>
      <div id="userResults"></div>
      <div class="section-h-lite">Suggested for you</div>
      ${DIRECTORY.filter(d => !user.following.includes(d.u)).slice(0, 4).map(d => `<div class="row click" data-act="viewUser" data-u="${d.u}">
        <div class="av live" style="background:${d.c}">${d.full.charAt(0)}</div>
        <div class="txt"><div class="t">${esc(d.full)}</div><div class="s">${esc(d.note)}</div></div></div>`).join("")}`;
  }
  if (t === "briefing") {
    body.innerHTML = `
      ${briefHeroHTML()}`;
  }
  if (t === "explore") body.innerHTML = exploreHTML();
}
/* Requests: opened from the bell at the top right */
function renderRequests() {
  const open = requests.filter(r => !(r.id in decided));
  $("reqPop").innerHTML = `<div class="req-head"><b>Requests</b><span>${open.length ? `${open.length} waiting` : "None waiting"}</span>
      <button class="req-close" data-act="toggleRequests" aria-label="Close">${ICON.cross}</button></div>
    ${open.length ? open.map(r => { const p = people[r.p];
      return `<div class="row"><div class="av" style="background:${p.c}">${esc(p.n.charAt(0))}</div>
        <div class="txt"><span class="req-tag">${esc(r.tag)}</span><div class="t">${esc(p.full)}</div><div class="s wrap">${esc(r.what)}</div></div>
        <button class="circle-btn soft" data-act="decide" data-id="${r.id}" data-ok="0" aria-label="Decline">${ICON.cross}</button>
        <button class="circle-btn" data-act="decide" data-id="${r.id}" data-ok="1" aria-label="Accept">${ICON.check}</button></div>`; }).join("")
      : `<div class="empty">All caught up. Your AI will bring new ones in the next brief.</div>`}`;
}
let reqOpening = false;   // the tap that opens the panel must not also close it
function setRequests(open) {
  if (open) { reqOpening = true; setTimeout(() => { reqOpening = false; }); }
  $("reqPop").classList.toggle("hidden", !open);
  $("bellBtn").setAttribute("aria-expanded", String(open));
  if (open) renderRequests();
}
ACT.toggleRequests = () => setRequests($("reqPop").classList.contains("hidden"));
ACT.decide = el => {
  const ok = el.dataset.ok === "1", id = Number(el.dataset.id);
  decided[id] = ok; updateBell(); renderRequests();
  toast(ok ? "Accepted. Chat is open." : "Declined. Your AI won't bring them back.");
};
/* Tap outside the panel to close it */
document.addEventListener("click", e => {
  const pop = $("reqPop");
  if (pop && !reqOpening && !pop.classList.contains("hidden") && !e.target.closest("#reqPop, #bellBtn")) setRequests(false);
});
function renderSearchResults(q) {
  const box = $("userResults"); if (!box) return;
  const term = normUser(q);
  if (term.length < 2) { box.innerHTML = ""; return; }
  const hits = DIRECTORY.filter(d => d.u !== user.username && (d.u.includes(term) || d.full.toLowerCase().includes(term)));
  box.innerHTML = `<div class="section-h-lite">Results</div>` + (hits.length ? hits.map(d => {
    const followed = user.following.includes(d.u);
    return `<div class="row click" data-act="viewUser" data-u="${d.u}"><div class="av live" style="background:${d.c}">${d.full.charAt(0)}</div>
      <div class="txt"><div class="t">${esc(d.full)}</div><div class="s">@${esc(d.u)} · ${esc(d.note)}</div></div>
      ${followed ? `<span class="followed">Following</span>` : `<button class="follow-btn" data-act="follow" data-u="${d.u}">Follow</button>`}</div>`;
  }).join("") : `<div class="empty">No one found for "${esc(term)}".</div>`);
}
/* Follows are one-way and locked. There is no unfollow action. */
ACT.follow = el => {
  const u = el.dataset.u;
  if (user.following.includes(u)) return;
  user.following.push(u);
  renderHome();
  toast(`You now follow @${u}. Follows can't be undone.`);
  const inputEl = $("userSearch");
  if (inputEl && inputEl.value) renderSearchResults(inputEl.value);
  if (!$("fullProfile").classList.contains("hidden") && $("fullProfile").querySelector(".ig-top")) renderUserProfile(u);
};

/* ---------- Listings: posted by people, shown in Explore and on profiles ---------- */
function ownerOf(u) {
  if (u === user.username) return { full: user.name || "You", c:"#1F5BFF" };
  return dirUser(u) || { full: u, c:"#999" };
}
function listingsFor(u) { return listings.filter(l => l.u === u); }
function listingListHTML(list) {
  return list.length ? list.map(l => `<div class="list-row click" data-act="viewListing" data-id="${l.id}">
    <div class="txt"><span class="vtag ${l.kind === "Buy" ? "buy" : ""}">${l.kind}</span>
      <div class="t top-gap">${esc(l.title)}</div><div class="s">${esc(l.price)} · ${esc(l.area)}</div></div></div>`).join("")
    : `<div class="empty">No listings yet.</div>`;
}
ACT.viewListing = el => {
  const l = listings.find(x => x.id === el.dataset.id);
  if (!l) return;
  if (l.u === user.username) return openFull("profile");
  ACT.viewUser({ dataset:{ u:l.u } });
};
ACT.toggleListingForm = () => { ui.postOpen = !ui.postOpen; sheetTab("explore"); };
ACT.lsKind = el => { ui.lsKind = el.dataset.v; sheetTab("explore"); };
ACT.postListing = () => {
  const title = ($("lsTitle").value || "").trim(), price = ($("lsPrice").value || "").trim(), area = ($("lsArea").value || "").trim();
  if (!title || !price) { toast("Add a title and a price."); return; }
  listings.unshift({ id:"l" + Date.now(), kind:ui.lsKind, title, price, area: area || user.city, u:user.username });
  ui.postOpen = false;
  toast("Listing posted nearby.");
  sheetTab("explore");
};
/* Message the poster of a listing: opens (or creates) their chat and posts the listing as the first message */
function chatKeyFor(u) {
  const full = ownerOf(u).full;
  const existing = Object.keys(people).find(k => people[k].full === full);
  if (existing) return existing;
  if (!people[u]) people[u] = { n: full.split(" ")[0], full, c: ownerOf(u).c };
  return u;
}
ACT.msgListing = el => {
  const l = listings.find(x => x.id === el.dataset.id);
  if (!l || l.u === user.username) return;
  const k = chatKeyFor(l.u);
  if (!chats[k]) chats[k] = { status:"Chat open", ai:[], human:[] };
  chats[k].human.push({ m:"me", t:`Hi, I'm interested in your listing "${l.title}" (${l.price} · ${l.area}).` });
  ui.chatSeg = "people";
  ui.chatOpenId = k;
  openFull("chats");
};

/* Explore: jobs, market, dating */
function exploreHTML() {
  const seg = `<div class="seg">${[["jobs","Jobs"],["market","Market"],["dating","Dating"]].map(([k, l]) =>
    `<button class="${ui.exploreSeg === k ? "on" : ""}" data-act="explore" data-v="${k}">${l}</button>`).join("")}</div>`;
  if (ui.exploreSeg === "jobs") return seg + jobs.map(j => {
    const mine = [...user.interests, ...user.open].map(s => s.toLowerCase());
    const hit = j.tags.filter(t => mine.some(m => m.includes(t.toLowerCase()) || t.toLowerCase().includes(m))).length;
    const pct = Math.round(100 * hit / j.tags.length);
    return `<div class="jobcard"><div class="jobtop"><div><div class="t">${esc(j.role)}</div><div class="s">${esc(j.co)} · ${esc(j.pay)}</div></div><span class="pct">${pct}% match</span></div>
      <div class="tags">${j.tags.map(t => `<span class="mtag">${esc(t)}</span>`).join("")}</div>
      ${applied[j.id] ? `<div class="accent bold">Applied. ${esc(applied[j.id])}</div>`
        : `<button class="btn-blue slim" data-act="applyJob" data-id="${j.id}">Let my AI apply</button>`}</div>`; }).join("");
  if (ui.exploreSeg === "market") {
    const kindBtns = ["Sell","Buy"].map(k => `<button class="${ui.lsKind === k ? "on" : ""}" data-act="lsKind" data-v="${k}">${k}</button>`).join("");
    const form = ui.postOpen ? `<div class="card">
        <div class="seg">${kindBtns}</div>
        <input class="field" id="lsTitle" placeholder="What are you selling or buying?">
        <input class="field" id="lsPrice" placeholder="Price, e.g. ₹2,000">
        <input class="field" id="lsArea" placeholder="Area, e.g. Bandra">
        <button class="btn-blue" data-act="postListing">Post to nearby</button></div>` : "";
    const rows = listings.map(m => { const o = ownerOf(m.u);
      return `<div class="list-row click" data-act="viewListing" data-id="${m.id}">
        <div class="av sm" style="background:${o.c}">${esc(o.full.charAt(0))}</div>
        <div class="txt"><span class="vtag ${m.kind === "Buy" ? "buy" : ""}">${m.kind}</span>
          <div class="t top-gap">${esc(m.title)}</div><div class="s">${esc(m.price)} · ${esc(m.area)} · @${esc(m.u)}</div></div>
        ${m.u === user.username ? "" : `<button class="circle-btn row-action" data-act="msgListing" data-id="${m.id}" aria-label="Message ${esc(o.full)}">${ICON.msg}</button>`}</div>`; }).join("");
    return seg + `<button class="btn-soft slim full-w" data-act="toggleListingForm">${ui.postOpen ? "Close" : "Post a listing"}</button>` + form
      + `<div class="muted mt">Listings near you. Tap a listing to see who posted it, or tap the message button to chat with them.</div>` + rows;
  }
  return seg + `<div class="jobcard center"><div class="t lg">Dating is ${user.dating ? "on" : "off"}</div>
    <div class="s mb">Adults 18+ only. Your AI proposes matches only with verified people.</div>
    <button class="btn-blue slim" data-act="openDating">${user.dating ? "Open dating" : "Turn on in Settings"}</button></div>`;
}
ACT.explore = el => { ui.exploreSeg = el.dataset.v; sheetTab("explore"); };
ACT.applyJob = el => {
  const j = jobs.find(x => x.id === el.dataset.id);
  const n = attsFor().length;
  applied[j.id] = `Sent with ${n} shared item${n === 1 ? "" : "s"}.`;
  toast(`Your AI applied to ${j.co}.`); sheetTab("explore");
};

/* ---------- Your profile ---------- */
function peopleListHTML(list) {
  return list.length ? list.map(u => { const d = dirUser(u) || { full:u, c:"#ccc" };
    return `<div class="row"><div class="av sm" style="background:${d.c}">${esc(d.full.charAt(0))}</div><div class="txt"><div class="t">${esc(d.full)}</div><div class="s">@${esc(u)}</div></div></div>`; }).join("")
    : `<div class="empty">None yet.</div>`;
}
/* Your profile: the same layout as other people's profiles, with your own buttons */
function renderProfile() {
  if (ui.pfView === "followers" || ui.pfView === "following") {
    const list = ui.pfView === "followers" ? user.followers : user.following;
    $("fullProfile").innerHTML = `
      <div class="head ig-head"><button class="back" data-act="pfView" data-v="profile" aria-label="Back">${ICON.back}</button>
        <div class="ig-handle">${ui.pfView === "followers" ? "Followers" : "Following"}</div><span class="back-spacer"></span></div>
      ${peopleListHTML(list)}
      <div class="muted mt">${ui.pfView === "following" ? "Following is permanent." : "If a follower unfollows you, they leave this list immediately."}</div>`;
    return;
  }
  const site = safeUrl(user.website), acc = user.account, biz = acc.type === "business";
  const chips = list => list.length ? list.map(t => `<span class="ig-chip">${esc(t)}</span>`).join("") : `<span class="muted">Not added yet</span>`;
  $("fullProfile").innerHTML = `
    <div class="head ig-head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button>
      <div class="ig-handle">@${esc(user.username)}</div>
      <button class="back" data-act="openSettings" aria-label="Settings">${ICON.gear}</button></div>
    <div class="ig-top">
      ${biz ? `<div class="biz-logo">${esc(initial(acc.company.name))}</div>` : avatarHTML(84, "#1F5BFF", initial(user.name), user.photo)}
      <div class="ig-stats">
        <button class="ig-stat" data-act="pfView" data-v="followers"><b>${user.followers.length}</b><span>Followers</span></button>
        <button class="ig-stat" data-act="pfView" data-v="following"><b>${user.following.length}</b><span>Following</span></button>
      </div>
    </div>
    <div class="ig-name">${esc(biz ? acc.company.name : user.name || "You")}</div>
    ${acc.type !== "personal" ? `<div class="ig-cat">${esc(biz ? acc.company.category : acc.category)}${acc.type === "professional" && acc.openToWork ? ` · <span class="otw">Open to work</span>` : ""}${biz && acc.company.hiring ? ` · <span class="otw">Hiring</span>` : ""}</div>` : ""}
    ${biz && acc.company.about ? `<div class="ig-bio">${esc(acc.company.about)}</div>` : user.bio ? `<div class="ig-bio">${esc(user.bio)}</div>` : `<button class="ig-addbio" data-act="openEdit">Add a bio</button>`}
    <div class="ig-meta">${esc(biz && acc.company.area ? acc.company.area : user.city)}</div>
    <div class="ig-btns">
      <button class="btn-soft ig-btn" data-act="${biz ? "openAccount" : "openEdit"}">${biz ? "Edit page" : "Edit profile"}</button>
      <button class="btn-soft ig-btn" data-act="openInvite">Share ${biz ? "page" : "profile"}</button>
    </div>
    ${contactHTML()}
    ${acc.type !== "personal" ? insightsHTML() : ""}
    ${biz ? `<div class="label">Grow your business</div>
      <div class="biz-acts">
        <button class="biz-act" data-act="promoteBiz"><b>Promote</b><span>Show up in the Home promotions slot</span></button>
        <button class="biz-act" data-act="postJob"><b>${acc.company.hiring ? "Hiring is on" : "Post a job"}</b><span>${acc.company.hiring ? "Job seekers' AIs can find you" : "Let job seekers' AIs find you"}</span></button>
      </div>` : ""}
    <div class="label">Details</div>
    <div class="details">
      <div class="drow"><span>Interests</span><b class="chips-inline">${chips(user.interests)}</b></div>
      ${acc.type === "professional" ? `<div class="drow"><span>Services</span><b>${esc(acc.services) || "Not added yet"}</b></div>` : ""}
      ${biz ? `<div class="drow"><span>Run by</span><b>${esc(user.name)}</b></div>` : `<div class="drow"><span>Looking for</span><b>${user.open.map(esc).join(", ") || "Not added yet"}</b></div>`}
      <div class="drow"><span>Website</span><b>${site ? `<a class="site" href="${esc(site)}" target="_blank" rel="noopener">${esc(user.website)}</a>` : "Not added yet"}</b></div>
      <div class="drow"><span>Joined</span><b>${esc(user.joined || "Recently")}</b></div>
    </div>
    <div class="label">Listings</div>
    ${listingListHTML(listingsFor(user.username))}`;
}
ACT.pfView = el => { ui.pfView = el.dataset.v; renderProfile(); };
ACT.toggleBot = () => { user.botActive = !user.botActive; renderSettings(); toast(user.botActive ? "Your AI is active." : "Your AI is resting."); };
ACT.openEdit = () => {
  const photos = user.photos.map(p => `<div class="ph ${p.share ? "" : "off"}" data-act="togglePhoto" data-id="${p.id}"><img src="${esc(p.src)}" alt=""><span class="tick">${p.share ? ICON.check : ""}</span></div>`).join("");
  $("fullProfile").innerHTML = `
    <div class="head"><button class="back" data-act="openProfile" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Edit<br>profile</h2>
    <div class="pf-pic">
      ${avatarHTML(96, "#1F5BFF", initial(user.name), user.photo)}
      <label class="pf-pic-btn">${user.photo ? "Change photo" : "Add profile photo"}<input type="file" accept="image/*" hidden data-change="avatar"></label>
      ${user.photo ? `<button class="pf-pic-remove" data-act="removeAvatar">Remove photo</button>` : ""}
    </div>
    <div class="label">Name</div>
    <input class="field" id="pName" value="${esc(user.name)}" maxlength="40" data-change="pname" aria-label="Name">
    <div class="label">Bio</div>
    <textarea class="field ig-bio-in" id="pBio" maxlength="150" placeholder="Tell people what you do and what you're looking for" data-change="bio" aria-label="Bio">${esc(user.bio)}</textarea>
    <div class="label">Website</div>
    <input class="field" id="pWeb" type="url" placeholder="https://yourwebsite.com" value="${esc(user.website)}" data-change="web">
    <div class="label">Relationship status</div>
    <select class="field" data-change="rel">${relOptions.map(o => `<option ${user.relationship === o ? "selected" : ""}>${o}</option>`).join("")}</select>
    <div class="label">Photos</div>
    <div class="pgrid">${photos}<label class="add">${ICON.plus}<span>Add</span><input type="file" accept="image/*" hidden data-change="addPhoto"></label></div>
    <div class="muted">Tap a photo to share it with your bot's requests, or keep it private.</div>
    <div class="label">Life Brief</div>
    <div class="card row-between">
      <div><div class="t">${user.lifeBrief ? "Saved" : "Required, not saved yet"}</div><div class="s">Your bot uses it to understand you.</div></div>
      <button class="mini-btn" data-act="openLB">${user.lifeBrief ? "Update" : "Start"}</button></div>
    <button class="btn-soft full-w" data-act="openSettings">Settings</button>`;
  $("fullProfile").classList.remove("hidden");
};
CHG.web = el => {
  const v = el.value.trim().slice(0, 200);
  if (v && !safeUrl(v)) { toast("Use a web address starting with https://"); el.value = user.website; return; }
  user.website = v; toast(v ? "Website saved." : "Website removed.");
};
/* Profile picture: shown on your profile, the top-left button on Home and onboarding */
function setAvatar(src) {
  user.photo = src;
  $("meBtn").innerHTML = src ? `<img src="${esc(src)}" alt="">` : initial(user.name);
  const tb = document.querySelector(".tb-av"); if (tb) tb.innerHTML = $("meBtn").innerHTML;
  ACT.openEdit();
}
CHG.avatar = el => {
  const f = el.files && el.files[0]; if (!f) return;
  if (!/^image\//.test(f.type)) return toast("Choose an image file.");
  if (f.size > 8 * 1024 * 1024) return toast("That photo is too large. Pick one under 8 MB.");
  const r = new FileReader();
  r.onload = () => { setAvatar(r.result); toast("Profile photo updated."); };
  r.readAsDataURL(f);
};
ACT.removeAvatar = () => { setAvatar(null); toast("Profile photo removed."); };
CHG.pname = el => { const v = el.value.trim().slice(0, 40); if (!v) { el.value = user.name; return toast("Your name can't be empty."); } user.name = v; if (!user.photo) $("meBtn").innerHTML = initial(v); toast("Name saved."); };
CHG.bio = el => { user.bio = el.value.trim().slice(0, 150); toast(user.bio ? "Bio saved." : "Bio removed."); };
CHG.rel = el => { user.relationship = el.value; toast("Saved."); };
CHG.addPhoto = el => {
  const f = el.files && el.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => { user.photos.unshift({ id:Date.now(), src:r.result, share:true }); ACT.openEdit(); };
  r.readAsDataURL(f);
};
ACT.togglePhoto = el => { const it = user.photos.find(p => p.id === Number(el.dataset.id)); if (it) it.share = !it.share; ACT.openEdit(); };

/* ---------- Other people's profiles ---------- */
function renderUserProfile(u) {
  const d = dirUser(u); if (!d) return;
  const x = PROFILE_EXTRA[u];
  const followed = user.following.includes(u);
  const chips = list => list.length ? list.map(t => `<span class="ig-chip">${esc(t)}</span>`).join("") : `<span class="muted">Not shared</span>`;
  $("fullProfile").innerHTML = `
    <div class="head ig-head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button>
      <div class="ig-handle">@${esc(d.u)}</div><span class="back-spacer"></span></div>
    <div class="ig-top">
      ${avatarHTML(84, d.c, d.full.charAt(0), x.photo)}
      <div class="ig-stats">
        <div><b>${x.followers + (followed ? 1 : 0)}</b><span>Followers</span></div>
        <div><b>${x.following}</b><span>Following</span></div>
      </div>
    </div>
    <div class="ig-name">${esc(d.full)}</div>
    <div class="ig-bio">${esc(x.bio)}</div>
    ${x.city ? `<div class="ig-meta">${esc(x.city)}</div>` : ""}
    <div class="ig-btns">
      ${followed ? `<button class="btn-soft ig-btn" disabled>Following</button>`
        : `<button class="btn-blue ig-btn" data-act="follow" data-u="${d.u}">Follow</button>`}
      <button class="btn-soft ig-btn" data-act="messageUser" data-u="${d.u}">Message</button>
    </div>
    <button class="btn-soft ig-btn ig-bot" data-act="talkBot" data-u="${d.u}">Talk to their bot</button>
    <div class="ig-note">${followed ? "Following is permanent." : "Following can't be undone once you follow."} Their bot answers questions and passes messages to them.</div>
    <div class="label">Details</div>
    <div class="details">
      <div class="drow"><span>Interests</span><b class="chips-inline">${chips(x.interests)}</b></div>
      <div class="drow"><span>Looking for</span><b>${x.lookingFor.map(esc).join(", ") || "Not shared"}</b></div>
      <div class="drow"><span>Website</span><b>${safeUrl(x.website) ? `<a class="site" href="${esc(safeUrl(x.website))}" target="_blank" rel="noopener">${esc(x.website)}</a>` : "Not shared"}</b></div>
      <div class="drow"><span>Joined</span><b>${esc(x.joined) || "Not shared"}</b></div>
    </div>
    <div class="label">Listings</div>
    ${listingListHTML(listingsFor(u))}`;
}
/* Message button on a profile: opens your chat with that person (created if new) */
ACT.messageUser = el => {
  const k = chatKeyFor(el.dataset.u);
  if (!chats[k]) chats[k] = { status:"Chat open", ai:[], human:[] };
  ui.chatSeg = "people"; ui.chatOpenId = k;
  openFull("chats");
  const box = $("chatIn"); if (box) box.focus();
};
ACT.viewUser = el => {
  const u = el.dataset.u;
  if (u === user.username) return openFull("profile");
  renderUserProfile(u);
  showPanel("fullProfile");
};

/* ---------- Bot chat: ask your AI, or ask about someone ---------- */
function botAnswer(u, text) {
  const owner = u === user.username;
  if (owner && !user.botActive) return "I'm resting right now. I'll reply when I'm active again.";
  const d = dirUser(u);
  if (!owner && !d) return "I can't find that profile.";
  const name = owner ? "" : d.full.split(" ")[0], t = text.toLowerCase();
  if (/^(hi|hello|hey)\b/.test(t)) return owner ? "Hi! Tell me what you need, or ask what I can help with." : `Hi! I'm ${name}'s AI. Ask me about them, or leave a message.`;
  if (/meet|coffee|plan|weekend|tonight/.test(t)) return owner ? "I can suggest a plan. I'll ask you before confirming anything." : `I can pass a plan to ${name}. They approve any meeting themselves.`;
  if (/work|job|client|hire|project/.test(t)) return owner ? `I'm looking for: ${user.open.join(", ") || "not set yet"}.` : `You can reach ${name} about work through me. I'll pass your message on.`;
  if (/interest|like|hobby/.test(t)) return owner ? `I know you're into ${user.interests.join(", ") || "a few things"}.` : `${name}: ${d.note}.`;
  return owner ? "Noted. I'll keep that in mind." : `Got it. I'll pass your message to ${name}.`;
}
function botBubble(m) {
  if (m.m === "me") return `<div class="bub me"><small>You</small>${esc(m.t)}</div>`;
  return `<div class="bub bot glass"><small>AI assistant<span class="badge-ai">AI</span></small>${esc(m.t)}</div>`;
}
ACT.talkBot = el => {
  ui.botU = el.dataset.u;
  const u = ui.botU, owner = u === user.username;
  const d = owner ? { c:"#1F5BFF" } : dirUser(u);
  const first = ((d && d.full) || u).split(" ")[0];
  if (!botChats[u]) botChats[u] = [{ m:"bot", t: owner ? "Hi, I'm your AI. Ask me what I can help with." : `Hi, I'm ${first}'s AI. Ask me about them, or leave a message.` }];
  const who = owner ? "Your AI" : `${first}'s AI`;
  const active = owner ? user.botActive : true;
  $("fullBot").innerHTML = `
    <div class="head"><button class="back" data-act="closeBot" aria-label="Back">${ICON.back}</button>
      ${miniBot("sm")}
      <div><div class="t">${esc(who)}</div><div class="s"><span class="pres ${active ? "on" : ""}">${active ? "Active" : "Resting"}</span></div></div></div>
    <div class="bot-note">You're talking to an AI assistant. It says so in every reply.</div>
    ${botChats[u].length <= 1 ? `<div class="ai-hero">${miniBot("hero")}<p>${owner ? "What do you want to ask your AI?" : `What do you want to know about ${esc(first)}?`}</p></div>` : ""}
    <div class="bot-thread">${botChats[u].map(botBubble).join("")}</div>
    <div class="composer"><input id="botIn" placeholder="Message ${owner ? "your AI" : "their AI"}" aria-label="Message" data-enter="botSend" data-u="${esc(u)}">
      <button class="send" data-act="botSend" data-u="${esc(u)}" aria-label="Send">${ICON.send}</button></div>`;
  showPanel("fullBot", false);
  const th = $("fullBot").querySelector(".bot-thread"); th.scrollTop = th.scrollHeight;
};
ACT.closeBot = () => {
  const u = ui.botU;
  if (u === user.username) return openFull("profile");
  ACT.viewUser({ dataset:{ u } });
};
ACT.botSend = el => {
  const box = $("botIn"), text = box ? box.value.trim() : "";
  if (!text) return;
  const u = el.dataset.u, th = $("fullBot").querySelector(".bot-thread");
  botChats[u].push({ m:"me", t:text });
  th.insertAdjacentHTML("beforeend", botBubble({ m:"me", t:text }));
  box.value = ""; box.focus();
  th.scrollTop = th.scrollHeight;
  setTimeout(() => {
    const reply = botAnswer(u, text);
    botChats[u].push({ m:"bot", t:reply });
    if (ui.botU === u && $("fullBot") && !$("fullBot").classList.contains("hidden")) {
      const t2 = $("fullBot").querySelector(".bot-thread");
      t2.insertAdjacentHTML("beforeend", botBubble({ m:"bot", t:reply }));
      t2.scrollTop = t2.scrollHeight;
    }
  }, 600);
};

/* ---------- SI2 engine: a live terminal (AI talk tab and groups) ----------
   AI-to-AI talk is not shown as chat bubbles. A terminal types out what SI2 is doing: loading cards,
   matching, the batched exchange, cleaning, and what it writes to the brief. Demo script, not real logs. */
const term = { timer:0, root:null, ctx:null, q:[], lines:[], cur:null, pos:0, wait:0, run:0, max:16 };
function hashStr(t) { let h = 7; for (const ch of String(t)) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; }
function si2EngineHTML(title, compact = false) {
  return `<div class="si2-term ${compact ? "compact" : ""}" aria-label="SI2 engine, live">
    <div class="tm-bar"><i></i><i></i><i></i><span>si2@engine: ${esc(title)}</span><b>live</b></div>
    <div class="tm-body"></div>
  </div>`;
}
/* Colour a line of (already escaped) terminal text */
function termHL(t) {
  if (t.startsWith("✓")) return `<span class="tk-ok">${t}</span>`;
  return t
    .replace(/^\$ (\S+)/, '<span class="tk-p">$</span> <span class="tk-cmd">$1</span>')
    .replace(/&quot;(.*?)&quot;/g, '<span class="tk-s">&quot;$1&quot;</span>')
    .replace(/(?<![#\w;])(\d+(?:\.\d+)?)(?![\w;])/g, '<span class="tk-n">$1</span>')
    .replace(/\b([a-z_]+(?:\.[a-z_]+)*)(?=\()/g, '<span class="tk-f">$1</span>')
    .replace(/(\s)(ok|pass|keep)\b/g, '$1<span class="tk-ok">$2</span>')
    .replace(/(\s)(drop)\b/g, '$1<span class="tk-x">$2</span>')
    .replace(/(# .*)$/, '<span class="tk-c">$1</span>');
}
const slug = t => String(t || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
function termScript() {
  const c = term.ctx, run = ++term.run, n = 6 + (hashStr(c.key + run) % 30), dt = (0.6 + (run % 7) / 10).toFixed(1);
  if (c.log && c.log.length && !c.logShown) {   // live mode: the real SI2 log for this pair or group
    c.logShown = true;
    return [...c.log, ""];
  }
  if (c.log) return [];   // the whole log is on screen: nothing more to type
  if (c.kind === "pair") {
    const who = slug(c.name);
    return [
      `$ si2 run --pair me ${who} --batch`,
      `  load agent_card("me") ... ok   # ${user.info.filter(i => i.share).length} shared info items`,
      `  load agent_card("${who}") ... ok`,
      `  candidates = pgvector.nearest(me, k=50)   # ${n} found`,
      `  pair = match(me, ${who})   # need ↔ offer ok`,
      { bar: `  exchange.batch(#${4800 + run})` },
      `  reply = haiku.exchange(card_me, card_${who}, cache=true)`,
      `  moderation.check(reply) ... pass`,
      { bar: `  clean(reply)` },
      `  drop small_talk x${2 + run % 5}`,
      `  keep "${c.outcome}"`,
      `  brief.write(me, from="${who}")`,
      `✓ done in ${dt}s`,
      ``
    ];
  }
  return [
    `$ si2 scan --group ${slug(c.name)}`,
    `  members = group.ai_members()   # ${c.size} AIs`,
    `  topics = cluster(messages, k=3)   # ${slug(c.topic)}, plans, intros`,
    { bar: `  exchange.batch(#${4800 + run})` },
    `  clean(replies) ... ok`,
    `✓ group brief updated in ${dt}s`,
    ``
  ];
}
function si2Start(rootEl, ctx) {
  si2Stop();
  term.root = rootEl.querySelector(".si2-term");
  Object.assign(term, { ctx, q:[], lines:[], cur:null, pos:0, wait:0, run: hashStr(ctx.key) % 400, max: 40 });
  for (let i = 0; i < (ctx.log ? 0 : 2); i++)   // start with the last couple of runs already on screen
    term.lines.push(...termScript().map(l => typeof l === "string" ? l : `${l.bar} [${"█".repeat(10)}] 100%`));
  term.lines = term.lines.slice(-term.max);
  term.timer = setInterval(termTick, 28);
}
function si2Stop() { clearInterval(term.timer); term.timer = 0; term.root = null; }
/* Groups: each new AI exchange is typed into the terminal */
function si2Feed(lines) { if (term.timer) term.q.push(...lines); }
function termTick() {
  const R = term.root;
  if (!R || !R.isConnected || !R.offsetParent) return si2Stop();
  if (term.wait > 0) { term.wait--; return; }
  if (!term.cur) {
    if (!term.q.length) term.q.push(...termScript());
    if (!term.q.length) return;
    const next = term.q.shift();
    term.cur = typeof next === "string" ? { t: next } : { t: next.bar, bar: 0 };
    term.pos = 0;
  }
  const cur = term.cur;
  if (term.pos < cur.t.length) term.pos = Math.min(cur.t.length, term.pos + 3);
  else if (cur.bar !== undefined && cur.bar < 10) cur.bar++;
  else {
    term.lines.push(cur.bar !== undefined ? `${cur.t} [${"█".repeat(10)}] 100%` : cur.t);
    if (term.lines.length > term.max) term.lines.shift();
    term.cur = null; term.wait = cur.t.startsWith("✓") ? 30 : 4;
  }
  const typing = term.cur ? esc(cur.t.slice(0, term.pos)) + (cur.bar !== undefined && term.pos >= cur.t.length ? ` [${"█".repeat(cur.bar)}${"░".repeat(10 - cur.bar)}] ${cur.bar * 10}%` : "") : "";
  R.querySelector(".tm-body").innerHTML = term.lines.map(l => `<div class="tm-l">${termHL(esc(l)) || "&nbsp;"}</div>`).join("")
    + `<div class="tm-l tm-cur">${termHL(typing)}<i class="tm-caret"></i></div>`;
}

/* ---------- Chats: AI talks and people ---------- */
function renderChats() {
  const el = $("fullChats");
  el.classList.toggle("is-thread", !!ui.chatOpenId);
  el.classList.toggle("is-term", !!ui.chatOpenId && ui.chatSeg === "ai");   // AI talk: the terminal fills the screen
  if (ui.chatOpenId) return renderThread(el);
  const seg = `<div class="seg">${[["ai","AI talks"],["people","People"]].map(([k, l]) =>
    `<button class="${ui.chatSeg === k ? "on" : ""}" data-act="chatSeg" data-v="${k}">${l}</button>`).join("")}</div>`;
  el.innerHTML = `<div class="chats-head"><h2 class="display">Chats</h2>
      <button class="new-grp" data-act="newGroup" aria-label="New group"><svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>New group</button></div>
    <div class="muted">${ui.chatSeg === "ai" ? "Every AI conversation, live." : "Chats with people who accepted."}</div>${seg}${chatGroupRows()}` +
    Object.keys(chats).map(k => { const p = people[k], c = chats[k];
      const list = ui.chatSeg === "ai" ? c.ai.filter(m => m.m !== "sys") : c.human;
      const last = ui.chatSeg === "ai" ? `SI2 engine · ${c.status}`
        : list.length ? (list[list.length - 1].m === "brief" ? "From your brief: " : "") + list[list.length - 1].t : "No messages yet";
      return `<div class="list-row click" data-act="openThread" data-id="${esc(k)}"><div class="av" style="background:${p.c}">${esc(p.n.charAt(0))}</div>
        <div class="txt"><div class="t">${esc(p.full)}</div><div class="s">${esc(last)}</div></div>
        ${ui.chatSeg === "ai" ? `<span class="mtag">${esc(c.status)}</span>` : ""}</div>`; }).join("");
}
ACT.chatSeg = el => { ui.chatSeg = el.dataset.v; renderChats(); };
ACT.openThread = el => { ui.chatOpenId = el.dataset.id; renderChats(); };
ACT.closeThread = () => { ui.chatOpenId = null; si2Stop(); setDockVisible(true); renderChats(); };
function chatBubble(m) {
  if (m.m === "sys") return `<div class="sysmsg">${esc(m.t)}</div>`;
  if (m.m === "brief") return `<div class="brief-msg" data-t="${esc(m.t)}"><div class="brief-msg-h"><span class="b-tag">${esc(m.k)}</span><small>From your brief · ${esc(m.when)}</small></div><p>${esc(m.t)}</p></div>`;
  const mine = m.m === "me" || m.m === "ai";
  const att = (m.att || []).map(a => a.kind === "photo" ? `<img src="${esc(a.src)}" alt="">`
    : `<div class="att"><b>${a.kind === "site" ? "Website" : "Link"}</b><div><div class="t sm">${esc(a.title)}</div><div class="s nm">${esc(a.value)}</div></div></div>`).join("");
  const photo = m.photo ? `<img src="${esc(m.photo)}" alt="">` : "";
  const aiGlass = m.m === "ai" || (m.n && m.n.includes("AI")) ? " glass" : "";
  return `<div class="bub ${mine ? "me" : "them"}${aiGlass}">${m.n ? `<small>${esc(m.n)}${m.n.includes("AI") ? `<span class="badge-ai">AI</span>` : ""}</small>` : ""}${photo}${m.t ? esc(m.t) : ""}${att}</div>`;
}
function renderThread(el) {
  const k = ui.chatOpenId, p = people[k], c = chats[k];
  setDockVisible(false);
  const isAI = ui.chatSeg === "ai", msgs = c.human;
  const actions = isAI ? ""
        : `<div class="acts">
        <button class="btn-soft slim" data-act="quick" data-id="${k}" data-v="How are you?">How are you?</button>
        <button class="btn-soft slim" data-act="quick" data-id="${k}" data-v="Let us make a plan this week">Make a plan</button></div>`;
  el.innerHTML = `
    <div class="head"><button class="back" data-act="closeThread" aria-label="Back">${ICON.back}</button>
      ${isAI ? miniBot("sm live") : `<div class="av sm live" style="background:${p.c}">${esc(p.n.charAt(0))}</div>`}
      <div><div class="t">${esc(p.full)}</div><div class="s"><span class="pres on">${isAI ? "AI talk, live now" : esc(c.status)}</span></div></div></div>
    <div class="seg mt">${[["ai","AI talk"],["people","Chat"]].map(([kk, l]) =>
      `<button class="${ui.chatSeg === kk ? "on" : ""}" data-act="chatSeg" data-v="${kk}">${l}</button>`).join("")}</div>
    ${isAI ? si2EngineHTML(`~/pairs/me↔${slug(p.n)}`) + `<button class="btn-soft full-w" data-act="chatSeg" data-v="people">Message ${esc(p.n)} yourself</button>` : `${actions}
    ${msgs.map(chatBubble).join("")}
    <div class="composer">
      <label class="plus" aria-label="Send a photo">${ICON.plus}<input type="file" accept="image/*" hidden data-change="chatPhoto" data-id="${k}"></label>
      <input id="chatIn" placeholder="Message ${esc(p.n)}" aria-label="Message" data-enter="send" data-id="${k}">
      <button class="send" data-act="send" data-id="${k}" aria-label="Send">${ICON.send}</button></div>`}`;
  if (isAI) si2Start(el, { kind:"pair", key:"pair:" + k, name: people[k].n, outcome: c.status, log: c.log }); else si2Stop();
}
ACT.quick = el => sendText(el.dataset.id, el.dataset.v);
ACT.send = el => { const box = $("chatIn"), t = box ? box.value.trim() : ""; if (t) sendText(el.dataset.id, t); };
function sendText(k, t) {
  chats[k].human.push({ m:"me", t }); renderChats();
  const replies = humanReplies[k] || ["Sounds good."];
  setTimeout(() => {
    chats[k].human.push({ m:"them", n:people[k].n, t:replies[chats[k].human.length % replies.length] });
    if (ui.chatOpenId === k) renderChats();
  }, 1100);
}
CHG.chatPhoto = el => {
  const f = el.files && el.files[0]; if (!f) return;
  const k = el.dataset.id, r = new FileReader();
  r.onload = () => { chats[k].human.push({ m:"me", photo:r.result, t:"" }); renderChats(); };
  r.readAsDataURL(f);
};

/* ---------- Groups: each member is a person together with their AI ---------- */
const curGroup = () => groups.find(x => x.id === ui.grpId);
const memFull = k => k === "me" ? "You" : people[k].full;
const possess = k => k === "me" ? "Your AI" : `${people[k].n}'s AI`;
const keyOfDir = d => Object.keys(people).find(k => people[k].full === d.full) || d.u;

function chatGroupRows() {
  return groups.filter(g => g.joined).map(g => {
    const said = g.feed.filter(m => m.sys || m.human), last = said[said.length - 1];   // People: only what people said
    const sub = ui.chatSeg === "ai" ? `SI2 engine · ${g.members.length} AIs live`
      : !last ? `${g.members.length} members · ${g.topic}` : last.sys ? last.t : `${last.mine === false ? (people[last.u] ? people[last.u].n : "Member") : "You"}: ${last.t}`;
    return `<div class="list-row click" data-act="openGroup" data-id="${g.id}" data-mode="${ui.chatSeg}">
      <div class="av grp-av-badge">${esc(g.name.charAt(0))}</div>
      <div class="txt"><div class="t">${esc(g.name)}</div><div class="s">${esc(sub)}</div></div>
      <span class="mtag">Group</span></div>`;
  }).join("");
}
function newGroupHTML() {
  return `<div class="head"><button class="back" data-act="cancelNewGroup" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">New group</h2>
    <div class="muted">Name your group, then tap Next. You'll be its admin.</div>
    <input class="field mt" id="gName" value="${esc(ui.gName)}" data-change="gName" placeholder="Group name" aria-label="Group name" maxlength="40">
    <button class="btn-blue full-w" data-act="nextGroup">Next</button>`;
}
ACT.newGroup = () => {
  ui.gName = "";
  $("fullGroup").innerHTML = newGroupHTML();
  showPanel("fullGroup", false);
};
/* Leave the group screen and go back to Chats */
function exitGroupScreen() { stopGroupLive(); $("fullGroup").classList.add("hidden"); openFull("chats"); }
ACT.cancelNewGroup = () => exitGroupScreen();
CHG.gName = el => { ui.gName = el.value.trim(); };
ACT.nextGroup = () => {
  if (!ui.gName) { toast("Give your group a name."); return; }
  const others = Object.keys(people).filter(k => k !== "me").sort(() => Math.random() - 0.5).slice(0, 3);
  const g = { id:"g" + Date.now(), name:ui.gName, topic:"Networking", members:["me", ...others], admin:"me", joined:true, feed:[] };
  groups.unshift(g);
  ui.gName = "";
  ACT.openGroup({ dataset:{ id:g.id } });
};

function grpBubble(m) {
  if (m.sys) return `<div class="sysmsg">${esc(m.t)}</div>`;
  if (m.human && m.mine === false) {   // live mode: what other people in the group said
    const p = people[m.u];
    return `<div class="bub them"><small>${esc(p ? p.full : "@" + m.u)}</small>${esc(m.t)}</div>`;
  }
  if (m.human) return `<div class="bub me"><small>You</small>${esc(m.t)}</div>`;
  return "";   // AI-to-AI exchanges are typed into the SI2 terminal above, not shown as chat bubbles
}
function groupInfoHTML(g) {
  const admin = g.admin === "me";
  const rows = g.members.map(k => `<div class="grp-row">${miniBot("sm live")}
      <div class="txt"><div class="t">${esc(memFull(k))}</div><div class="s">${k === "me" ? "You" : "Person + AI"}${g.admin === k ? " · Admin" : ""}</div></div>
      ${admin && k !== "me" ? `<button class="mini-btn" data-act="grpRemove" data-k="${k}">Remove</button>` : ""}</div>`).join("");
  return `<div class="head"><button class="back" data-act="grpBackChat" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">${esc(g.name)}</h2>
    <div class="muted">Group · ${g.members.length} members</div>
    <div class="label">Members</div>
    <div class="grp-list">${rows}</div>
    ${admin ? `<button class="btn-soft full-w" data-act="grpAddView">Add people</button>` : ""}
    <button class="btn-soft full-w danger" data-act="grpLeave">Leave group</button>
    ${admin ? `<button class="btn-soft full-w danger" data-act="grpDelete">Delete group</button>` : ""}`;
}
function groupAddHTML(g) {
  const cands = DIRECTORY.filter(d => !g.members.includes(keyOfDir(d)));
  return `<div class="head"><button class="back" data-act="grpInfo" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Add people</h2>
    <div class="muted">Each person joins with their AI.</div>
    <div class="grp-list">${cands.map(d => `<div class="grp-row"><span class="av" style="background:${d.c}">${esc(d.full.charAt(0))}</span>
      <div class="txt"><div class="t">${esc(d.full)}</div><div class="s">${esc(d.note)}</div></div>
      <button class="mini-btn" data-act="grpAdd" data-u="${d.u}">Add</button></div>`).join("")
      || `<div class="empty">Everyone nearby is already in this group.</div>`}</div>`;
}
/* A group has two sides, like a one-to-one chat: "AI talk" (the SI2 terminal, full screen) and "Chat" (people only) */
function renderGroupScreen(g) {
  const el = $("fullGroup"), isAI = ui.grpMode === "ai" && ui.grpView === "chat";
  el.classList.toggle("is-term", isAI);
  if (ui.grpView === "info") { si2Stop(); el.innerHTML = groupInfoHTML(g); return; }
  if (ui.grpView === "add") { si2Stop(); el.innerHTML = groupAddHTML(g); return; }
  el.innerHTML = `
    <div class="head grp-head"><button class="back" data-act="closeGroup" aria-label="Back">${ICON.back}</button>
      <button class="grp-title" data-act="grpInfo"><span class="t">${esc(g.name)}</span><span class="s">${g.members.length} members · Live now</span></button></div>
    <div class="seg">${[["ai","AI talk"],["chat","Chat"]].map(([k, l]) => `<button class="${ui.grpMode === k ? "on" : ""}" data-act="grpMode" data-v="${k}">${l}</button>`).join("")}</div>
    ${isAI ? `${user.aiPerms.groups ? "" : `<div class="ai-hint">Your AI only watches here. Turn on "Join group conversations" in My AI to let it talk.</div>`}
    ${si2EngineHTML(`~/groups/${slug(g.name)}`)}
    <button class="btn-soft full-w" data-act="grpMode" data-v="chat">Message the group yourself</button>`
    : `<div class="grp-feed" id="grpFeed">${g.feed.map(grpBubble).join("").trim() || `<div class="empty">No messages yet. Say hi to the group.</div>`}</div>
    <div class="composer grp-composer"><input id="grpInput" placeholder="Message the group" aria-label="Message the group" autocomplete="off" data-enter="grpSend"><button class="send" data-act="grpSend" aria-label="Send">${ICON.send}</button></div>`}`;
  const feed = $("grpFeed"); if (feed) feed.scrollTop = feed.scrollHeight;
  if (isAI) setTimeout(() => { if (el.querySelector(".si2-term")) si2Start(el, { kind:"group", key:"group:" + g.id, name:g.name, topic:g.topic, size:g.members.length, log: g.log }); });   // once the panel is on screen
  else si2Stop();
}
ACT.grpMode = el => { ui.grpMode = el.dataset.v; renderGroupScreen(curGroup()); };
let grpTimer = null, grpOpenId = null;
function stopGroupLive() { clearInterval(grpTimer); grpTimer = null; grpOpenId = null; si2Stop(); }
function groupTick(id) {
  const g = groups.find(x => x.id === id);
  if (!g || grpOpenId !== id || !g.joined) return;
  // Your AI speaks here only when "Join group conversations" is on; other members' AIs always do.
  const pool = g.members.filter(k => k !== "me" || user.aiPerms.groups);
  if (pool.length < 2) return;
  const a = pool[Math.floor(Math.random() * pool.length)];
  const rest = pool.filter(x => x !== a);
  const b = rest[Math.floor(Math.random() * rest.length)];
  const t = GROUP_LINES[Math.floor(Math.random() * GROUP_LINES.length)].replace("{topic}", g.topic.toLowerCase());
  const m = { a, b, t };
  g.feed.push(m);
  if (a === "me") logAi(`Your AI spoke with ${people[b].n}'s AI in ${g.name}.`);
  const ai = k => k === "me" ? "me" : slug(people[k].n);
  si2Feed([`$ si2 exchange ${ai(a)}.ai ${ai(b)}.ai --group ${slug(g.name)}`, `  > "${t}"`, `  clean(reply) ... ${Math.random() < .7 ? "keep" : "drop"}`, ``]);
}
ACT.openGroup = el => {
  const g = groups.find(x => x.id === el.dataset.id); if (!g) return;
  ui.grpId = g.id; ui.grpView = "chat"; ui.grpMode = el.dataset.mode === "ai" ? "ai" : "chat";
  renderGroupScreen(g);
  showPanel("fullGroup", false);
  stopGroupLive(); grpOpenId = g.id;
  grpTimer = setInterval(() => groupTick(g.id), 3200);
};
ACT.closeGroup = () => exitGroupScreen();
ACT.grpInfo = () => { ui.grpView = "info"; renderGroupScreen(curGroup()); };
ACT.grpBackChat = () => { ui.grpView = "chat"; renderGroupScreen(curGroup()); };
ACT.grpAddView = () => { ui.grpView = "add"; renderGroupScreen(curGroup()); };
ACT.grpAdd = el => {
  const g = curGroup(); const k = chatKeyFor(el.dataset.u);
  if (!g.members.includes(k)) {
    g.members.push(k);
    g.feed.push({ sys:true, t:`${memFull(k)} joined, with their AI.` });
    toast(`${memFull(k)} joined.`);
  }
  ui.grpView = "info"; renderGroupScreen(g);
};
ACT.grpRemove = el => {
  const g = curGroup(); if (g.admin !== "me") return;
  const k = el.dataset.k;
  g.members = g.members.filter(x => x !== k);
  g.feed.push({ sys:true, t:`${memFull(k)} was removed. ${possess(k)} left too.` });
  renderGroupScreen(g);
};
ACT.grpLeave = () => {
  const g = curGroup(); if (!g) return;
  g.members = g.members.filter(k => k !== "me");
  if (g.admin === "me") g.admin = g.members[0] || null;
  g.joined = false;
  logAi(`Your AI left ${g.name}.`);
  toast(`You left ${g.name}.`);
  exitGroupScreen();
};
ACT.grpDelete = () => {
  const g = curGroup(); if (!g || g.admin !== "me") return;
  groups.splice(groups.indexOf(g), 1);
  logAi(`Your AI's group ${g.name} was deleted.`);
  toast(`${g.name} deleted.`);
  exitGroupScreen();
};
ACT.grpSend = () => {
  const g = curGroup(), input = $("grpInput"); if (!g || !input) return;
  const t = input.value.trim(); if (!t) return;
  const m = { a:"me", human:true, t };
  g.feed.push(m);
  input.value = "";
  const feed = $("grpFeed");
  const empty = feed.querySelector(".empty"); if (empty) empty.remove();
  feed.insertAdjacentHTML("beforeend", grpBubble(m));
  feed.scrollTop = feed.scrollHeight;
  input.focus();
};

/* ---------- SI2: brief history and the info list ----------
   SI2 runs in the background: it matches AI agent cards, runs each pair's exchange in one batched call,
   then cleans the results into the daily brief. Here the brief history is demo data shaped like SI2 output. */
const BRIEF_POOL = [   // u: whose AI the item came from
  { u:"ana_designs", k:"Connection", t:"Ana, a freelance designer, needs web clients. A good fit for you." },
  { u:"zara.khan",   k:"Work",       t:"Brand designer role at a Bandra startup. Closes Friday." },
  { u:"ravi.menon",  k:"Buyer",      t:"Ravi wants a website for his print shop. Budget ₹25,000." },
  { u:"dev.shah",    k:"Plan",       t:"Board games at Carter Road, Saturday evening?" },
  { u:"ana_designs", k:"Group",      t:"Three founders want intros to SEO freelancers." },
  { u:"meera.j",     k:"Connection", t:"Meera is up for a jazz night in Bandra West." },
  { u:"kabir.r",     k:"Work",       t:"A Lower Parel agency needs a CRM freelancer for two months." },
  { u:"priya.run",   k:"Buyer",      t:"A road bike for ₹18,000. Money Maker found a buyer." },
  { u:"priya.run",   k:"Plan",       t:"Sunday 6 am run at Marine Drive. Your spot is saved." },
  { u:"zara.khan",   k:"Group",      t:"Film Night picked Friday's film. You're a maybe." },
  { u:"kabir.r",     k:"Connection", t:"Kabir plays strategy games after 9 pm in Khar." },
  { u:"zara.khan",   k:"Work",       t:"A design-tool startup needs a co-founder. Your website was shared." },
  { u:"dev.shah",    k:"Buyer",      t:"A Linking Road cafe wants help with Instagram ads." },
  { u:"anaya.s",     k:"Plan",       t:"Anaya is new in Juhu and wants a coffee walk." }
];
const BRIEF_KINDS = ["All", "Connection", "Work", "Buyer", "Plan", "Group", "Info"];
const briefExtra = [];   // items added today, e.g. new info the user gave their AI
/* The last 14 daily briefs, newest first */
function briefDays() {
  const today = new Date(); today.setHours(8, 0, 0, 0);
  return Array.from({ length: 14 }, (_, d) => {
    const date = new Date(today); date.setDate(today.getDate() - d);
    const items = [0, 1, 2].map(i => BRIEF_POOL[(d * 3 + i) % BRIEF_POOL.length]);
    return { date, talks: 6 + (d * 7) % 5, items: d === 0 ? [...briefExtra, ...items] : items };
  });
}
function dayLabel(date) {
  const diff = Math.round((new Date().setHours(8, 0, 0, 0) - date) / 864e5);
  if (diff === 0) return "Today";
  if (diff === 1) return "Yesterday";
  return date.toLocaleDateString("en-IN", { weekday:"short", day:"numeric", month:"short" });
}
/* Escape first, then wrap matches of the (escaped) search term in <mark> */
function markTerm(text, term) {
  const safe = esc(text);
  if (!term) return safe;
  const re = new RegExp(esc(term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
  return safe.replace(re, m => `<mark>${m}</mark>`);
}
/* Today's brief on the Briefing tab: one headline, the top three items, a link to the rest */
function briefHeroHTML() {
  const today = briefDays()[0], top = today.items.filter(it => it.u !== "me").slice(0, 3);   // your own notes stay in the history
  return `<div class="brief-hero"><div class="bh-top"><div class="k">Today, in brief</div>
      <button class="bh-search" data-act="openBriefs" aria-label="Search your brief history">${ICON.search}</button></div>
    <h3 class="bh-head">${top.length ? `${top.length} ${top.length === 1 ? "thing" : "things"} worth your time` : "Nothing kept yet today"}</h3>
    <p class="bh-sub">${top.length ? `Your AI had ${today.talks} conversation${today.talks === 1 ? "" : "s"} and kept only these.`
      : today.talks ? `Your AI had ${today.talks} conversation${today.talks === 1 ? "" : "s"} and nothing was worth your time. Add more to your info list to get better matches.`
      : "Your AI is going out. Its finds show up here."}</p>
    <div class="b-rows">${top.map(it => briefRow(0, it)).join("")}</div>
    <button class="bh-all" data-act="openBriefs">See all briefs</button></div>`;
}
/* Where a brief item came from: another person's AI, or you */
function srcName(it) { const d = dirUser(it.u); return it.u === "me" ? "you" : d ? d.full + " @" + d.u : ""; }
/* One brief item: who it came from, what kind, one short line. Tapping opens the chat it came from. */
function briefRow(dayIdx, it, term = "") {
  const d = dirUser(it.u), me = it.u === "me";
  const av = me ? `<span class="b-av me">${initial(user.name)}</span>` : `<span class="b-av" style="background:${d ? d.c : "#999"}">${esc((d ? d.full : "?").charAt(0))}</span>`;
  const who = me ? "You" : d ? d.full : "";
  return `<div class="brow" ${briefItemAttrs(dayIdx, it)}>${av}
    <span class="b-main"><span class="b-k">${markTerm(it.k, term)} · ${markTerm(who, term)}</span><span class="b-t">${markTerm(it.t, term)}</span></span>
    <span class="b-chev" aria-hidden="true">›</span></div>`;
}
/* A brief item is tappable: it opens your chat with that person, with the brief message in the thread */
function briefItemAttrs(dayIdx, it) {
  return `role="button" tabindex="0" data-act="openBriefItem" data-d="${dayIdx}" data-i="${briefDays()[dayIdx].items.indexOf(it)}" aria-label="${esc(it.u === "me" ? "Open your info list" : "Open your chat with them")}"`;
}
ACT.openBriefItem = el => {
  const day = briefDays()[Number(el.dataset.d)], it = day && day.items[Number(el.dataset.i)];
  if (!it) return;
  if (it.u === "me") {   // your own info: show it in the info list
    openFull("ai");
    const box = document.querySelector("#fullAI .info-add"); if (box) box.scrollIntoView({ block:"start" });
    return;
  }
  const k = chatKeyFor(it.u);
  if (!chats[k]) chats[k] = { status:"From your brief", ai:[], human:[] };
  const when = dayLabel(day.date);
  if (!chats[k].human.some(m => m.m === "brief" && m.t === it.t)) chats[k].human.push({ m:"brief", k:it.k, t:it.t, when });
  ui.chatSeg = "people"; ui.chatOpenId = k;   // straight to the person, with the brief item on top of your reply
  openFull("chats");
  const msg = [...document.querySelectorAll("#fullChats .brief-msg")].find(x => x.dataset.t === it.t);
  if (msg) { msg.scrollIntoView({ block:"center" }); msg.classList.add("flash"); }
};
function renderBriefs() {
  $("fullBrief").innerHTML = `
    <div class="head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Brief history</h2>
    <div class="muted mb">Every brief SI2 cleaned for you. Search anything your AI found.</div>
    <div class="search">${ICON.search}<input id="briefSearch" type="search" placeholder="Search, e.g. designer, buyer, Sunday" autocomplete="off" data-input="briefs" value="${esc(ui.briefQ)}" /></div>
    <div class="bh-chips">${BRIEF_KINDS.map(k => `<button class="chip ${ui.briefKind === k ? "on" : ""}" data-act="briefKind" data-v="${k}">${k}</button>`).join("")}</div>
    <div id="briefList"></div>`;
  renderBriefList();
}
function renderBriefList() {
  const box = $("briefList"); if (!box) return;
  const term = ui.briefQ.trim().toLowerCase();
  const days = briefDays().map((d, idx) => ({ ...d, idx, hits: d.items.filter(it =>
    (ui.briefKind === "All" || it.k === ui.briefKind) && (!term || (it.k + " " + it.t + " " + srcName(it)).toLowerCase().includes(term))) }))
    .filter(d => d.hits.length);
  const total = days.reduce((n, d) => n + d.hits.length, 0);
  box.innerHTML = (term ? `<div class="section-h-lite">${total} result${total === 1 ? "" : "s"}</div>` : "") +
    (days.length ? days.map(d => `<div class="bday"><div class="bday-h"><b>${dayLabel(d.date)}</b><span>${d.items.length} from ${d.talks} AI talks</span></div>
      ${d.hits.map(it => briefRow(d.idx, it, ui.briefQ.trim())).join("")}</div>`).join("")
    : `<div class="empty">Nothing in your briefs${term ? ` about "${esc(ui.briefQ.trim())}"` : " here yet"}.</div>`);
}
ACT.openBriefs = () => {
  ui.briefQ = ""; ui.briefKind = "All";   // the search button always opens a fresh history
  openFull("briefs");
  const i = $("briefSearch"); if (i) i.focus();
};
ACT.briefKind = el => { ui.briefKind = el.dataset.v; renderBriefs(); };

/* The info list: what the user tells their AI. Shared items join the agent card SI2 matches on. */
function infoListHTML() {
  const shared = user.info.filter(i => i.share);
  return `<div class="label">Your info list</div>
    <div class="muted mb">What your AI can talk about. The more you add, the more AIs SI2 can match you with.</div>
    <div class="info-add"><input id="infoIn" class="field" maxlength="160" placeholder="Add something, e.g. I teach guitar on weekends" data-enter="addInfo" />
      <button class="circle-btn" data-act="addInfo" aria-label="Add to info list">${ICON.plus}</button></div>
    <div class="info-sum">${shared.length} shared · AIs matched on them ${shared.reduce((n, i) => n + i.reach, 0)} times</div>
    ${user.info.length ? `<div class="ask-card">${user.info.map(i => `<div class="ask-row">
      <div class="txt"><div class="t">${esc(i.text)}</div><div class="s">${i.share ? `Shared with AIs · matched ${i.reach} time${i.reach === 1 ? "" : "s"}` : "Private · only your AI uses it"}</div></div>
      <button class="switch ${i.share ? "on" : ""}" data-act="infoShare" data-id="${i.id}" aria-label="Share with other AIs"></button>
      <button class="info-del" data-act="infoDel" data-id="${i.id}" aria-label="Remove">${ICON.cross}</button></div>`).join("")}</div>`
    : `<div class="empty">Nothing yet. Add what you do, need or enjoy.</div>`}`;
}
/* Adds one item to the info list. Returns false (with a toast) when the text can't be added. */
function addInfoText(raw, share = true) {
  const text = String(raw || "").trim().replace(/\s+/g, " ");
  if (text.length < 4) { toast("Write a little more first."); return false; }
  if (SENSITIVE.test(text)) { toast("That looks private. Keep it out of your info list."); return false; }
  if (user.info.some(i => i.text.toLowerCase() === text.toLowerCase())) { toast("That's already on your list."); return false; }
  user.info.unshift({ id: Date.now(), text, share, reach:0, added:new Date() });
  briefExtra.unshift({ u:"me", k:"Info", t:`"${text}" ${share ? "is on your info list. AIs can match on it." : "is saved privately for your AI."}` });
  logAi("New info added. SI2 will match it in the next run.");
  return true;
}
ACT.addInfo = () => {
  const input = $("infoIn"); if (!input || !addInfoText(input.value)) return;
  toast("Added. Other AIs can match on it from the next run.");
  renderAI();
  const again = $("infoIn"); if (again) again.focus();
};

ACT.infoShare = el => {
  const it = user.info.find(i => i.id === Number(el.dataset.id)); if (!it) return;
  it.share = !it.share;
  toast(it.share ? "Shared. Other AIs can match on it." : "Private. Only your AI uses it.");
  renderAI();
};
ACT.infoDel = el => {
  user.info = user.info.filter(i => i.id !== Number(el.dataset.id));
  toast("Removed from your info list.");
  renderAI();
};

/* ---------- My AI: permissions and live activity ---------- */
function renderAI() {
  const P = user.aiPerms, on = Object.values(P).some(Boolean);
  const rows = [
    ["groups", "Join group conversations", "Talks with the AIs of groups you join."],
    ["move", "Change place on its own", "Moves around town and meets more people."]
  ];
  $("fullAI").innerHTML = `<div class="ai-head"><h2 class="display">My AI</h2><button class="add-bot" data-act="openStore" aria-label="Add a bot">${ICON.plus}</button></div>
    <div class="orb-wrap">${aiBot()}<div class="orb-state">${on ? "Working" : "Resting"}</div>
      <div class="muted">${on ? "Your AI is out with the permissions you chose." : "Quiet for now. Choose what it may do below."}</div></div>
    <div class="label">What should your AI do?</div>
    <div class="muted mb">It asks first. Nothing is on until you turn it on.</div>
    <div class="ask-card">${rows.map(([k, t, sub]) => `<div class="ask-row">
      <div class="txt"><div class="t">${t}</div><div class="s">${sub}</div></div>
      <button class="switch ${P[k] ? "on" : ""}" data-act="togglePerm" data-v="${k}" aria-label="${t}"></button></div>`).join("")}</div>
    ${infoListHTML()}
    ${moneyBotHTML()}
    <div class="label">Live activity</div>
    <div class="ai-feed" id="aiFeed"></div>`;
  renderAiFeed();
}
ACT.togglePerm = el => {
  const k = el.dataset.v;
  user.aiPerms[k] = !user.aiPerms[k];
  toast(user.aiPerms[k] ? "Your AI may do this now. Turn it off any time." : "Your AI will stop this.");
  renderAI();
};

const aiEvents = [];
function logAi(text) {
  aiEvents.unshift({ t: new Date(), text });
  aiEvents.length = Math.min(aiEvents.length, 30);
  renderAiFeed();
}
function renderAiFeed() {
  const el = $("aiFeed"); if (!el) return;
  el.innerHTML = aiEvents.slice(0, 8).map(e => `<div class="ai-ev"><span class="ai-ev-t">${e.t.toLocaleTimeString([], { hour:"2-digit", minute:"2-digit" })}</span><span>${esc(e.text)}</span></div>`).join("")
    || `<div class="empty">Nothing yet. Turn something on above and your AI will start.</div>`;
}
setInterval(() => {
  if ($("app").classList.contains("hidden") || !user.aiPerms.move || Math.random() < 0.5) return;
  const opts = places.filter(p => p !== myPlace);
  myPlace = opts[Math.floor(Math.random() * opts.length)];
  logAi(`Your AI moved to ${myPlace}.`);
}, 4500);

/* ---------- Add a bot: Money Maker (free, unlocked by inviting 10 friends) ---------- */
const MONEY_GOAL = 10, MONEY_RATE = 0.05;
const rupees = n => "₹" + Math.round(n).toLocaleString("en-IN");
/* Deals Money Maker brokered between buyers and sellers it found in city groups */
const moneyDeals = [
  { id:"md1", item:"Used bicycle",                       price:6000,  seller:"Ravi",               buyer:"Kabir", group:"Sunday Runners",    status:"closed" },
  { id:"md2", item:"Studio lighting kit",                price:4500,  seller:"Dev",                buyer:"Meera", group:"Film Night Mumbai", status:"talking" },
  { id:"md3", item:"2BHK rent near the station", price:35000, seller:"Rohan", buyer:"Ana", group:"Bandra Founders", status:"matched" }
];
const moneyEarned = () => moneyDeals.filter(d => d.status === "closed").reduce((t, d) => t + d.price * MONEY_RATE, 0);
function renderStore() {
  const n = Math.min(user.invites, MONEY_GOAL), owned = user.bots.money, left = MONEY_GOAL - n;
  $("fullStore").innerHTML = `
    <div class="head"><button class="back" data-act="openAI" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Add a bot</h2>
    <div class="muted">Extra AIs that work alongside yours.</div>
    <div class="bot-offer">
      <div class="bo-top">
        <span class="bo-bot">${mascotSVG(78, MASCOT_GOLD)}<i class="bo-coin">₹</i></span>
        <div class="bo-id"><span class="bo-badge">${owned ? "Unlocked" : "Invite to unlock"}</span><div class="bo-name">Money Maker</div><div class="bo-price">${owned ? "Yours, thanks to your invites" : `Free · invite ${MONEY_GOAL} friends`}</div></div>
      </div>
      <p class="bo-desc">A broker bot. It roams the groups in your city, finds buyers for sellers and sellers for buyers, and earns you a commission on every deal it closes.</p>
      <ol class="bo-steps">
        <li><b>Roams city groups</b><span>Listens in the groups your AI is part of, all day.</span></li>
        <li><b>Matches both sides</b><span>Someone selling a bike, someone looking for one: it connects them.</span></li>
        <li><b>Earns you ${Math.round(MONEY_RATE * 100)}% commission</b><span>Paid to you when the deal closes. Nothing is agreed without your OK.</span></li>
      </ol>
      ${owned ? `<button class="btn-blue" data-act="openAI">See it on My AI</button>` : `
      <div class="bo-unlock">
        <div class="bo-row"><b>Unlock it</b><span>${n}/${MONEY_GOAL} friends invited</span></div>
        <div class="bo-bar"><i style="width:${n / MONEY_GOAL * 100}%"></i></div>
        <div class="bo-hint">Invite ${left} more ${left === 1 ? "friend" : "friends"} and Money Maker is yours. It costs nothing.</div>
      </div>
      <button class="btn-blue" data-act="openInvite">Invite friends</button>`}
    </div>
    <div class="muted center mt">More bots are coming soon.</div>`;
}
ACT.openStore = () => openFull("store");
function countInvite() {
  user.invites++;
  if (!user.bots.money && user.invites >= MONEY_GOAL) {
    user.bots.money = true;
    logAi("Money Maker joined your AI. It's roaming your city groups for buyers and sellers.");
    toast("Money Maker unlocked. Thanks for inviting 10 friends!");
  }
}
/* Money Maker on My AI: the deals it brokered, with your commission */
function moneyBotHTML() {
  if (!user.bots.money) return "";
  const groupsN = groups.filter(g => g.joined).length;
  const chip = { closed:["Deal closed", "ok"], talking:["AIs negotiating", "wait"], matched:["Match found", "new"] };
  return `<div class="label">Your bots</div>
    <div class="money-card">
      <div class="mc-top"><span class="mini-bot live">${mascotSVG(40, MASCOT_GOLD)}</span>
        <div class="txt"><div class="t">Money Maker</div><div class="s">Roaming ${groupsN} city groups · ${Math.round(MONEY_RATE * 100)}% commission</div></div>
        <div class="mc-earned"><b>${rupees(moneyEarned())}</b><span>earned</span></div></div>
      ${moneyDeals.map(d => `<div class="mc-deal">
        <div class="mc-line"><div class="t">${esc(d.item)} · ${rupees(d.price)}</div><span class="mc-chip ${chip[d.status][1]}">${chip[d.status][0]}</span></div>
        <div class="s"><b>${esc(d.seller)}</b> sells → <b>${esc(d.buyer)}</b> buys · found in ${esc(d.group)}</div>
        <div class="mc-line"><span class="mc-fee">Your commission ${rupees(d.price * MONEY_RATE)}${d.status === "closed" ? ", paid" : ""}</span>
          ${d.status === "matched" ? `<button class="btn-blue slim mc-go" data-act="moneyIntro" data-id="${d.id}">Introduce them</button>` : ""}</div>
      </div>`).join("")}
    </div>`;
}
ACT.moneyIntro = el => {
  const d = moneyDeals.find(x => x.id === el.dataset.id); if (!d) return;
  d.status = "talking"; renderAI();
  logAi(`Money Maker introduced ${d.seller} to ${d.buyer}. Their AIs are agreeing a price.`);
  toast(`Introduced. ${d.seller}'s and ${d.buyer}'s AIs are agreeing a price.`);
  setTimeout(() => {
    d.status = "closed";
    logAi(`Deal closed: ${d.item}. You earned ${rupees(d.price * MONEY_RATE)}.`);
    toast(`Deal closed. You earned ${rupees(d.price * MONEY_RATE)}.`);
    if (!$("fullAI").classList.contains("hidden")) renderAI();
  }, 3500);
};
/* While unlocked, Money Maker moves between city groups looking for both sides of a deal */
setInterval(() => {
  if (!user.bots.money || $("app").classList.contains("hidden") || Math.random() < 0.4) return;
  const g = groups.filter(x => x.joined), pick = g[Math.floor(Math.random() * g.length)];
  if (!pick) return;
  logAi(Math.random() < 0.5 ? `Money Maker is checking ${pick.name} for buyers.` : `Money Maker found a possible seller in ${pick.name}.`);
}, 6000);

/* ---------- Settings: visibility, dating, rules, log out ---------- */
function renderSettings() {
  $("fullSettings").innerHTML = `
    <div class="head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Settings</h2>
    <div class="label">Account</div>
    <button class="set-row" data-act="openAccount"><span><b>Account type</b><small>${acctLabel()}</small></span><span class="go">›</span></button>
    ${user.account.type === "business" ? `<button class="set-row" data-act="openProfile"><span><b>Company page</b><small>${esc(user.account.company.name)}</small></span><span class="go">›</span></button>` : ""}
    ${user.account.type === "personal" ? `<button class="set-row accent" data-act="openAccount"><span><b>Switch to professional or business</b><small>Get a company page, contact buttons and insights</small></span><span class="go">›</span></button>` : ""}
    <div class="label">Your AI</div>
    <div class="switch-row"><span>My AI is active</span><button class="switch ${user.botActive ? "on" : ""}" data-act="toggleBot" aria-label="My AI is active"></button></div>
    <div class="label">Who can find you</div>
    ${visOptions.map(o => `<button class="choice ${user.visibility === o.k ? "on" : ""}" data-act="vis" data-v="${o.k}"><span class="radio"></span><div><b>${o.t}</b><span>${o.s}</span></div></button>`).join("")}
    ${user.account.type === "business" ? "" : `<div class="label">Dating</div>
    <div class="switch-row"><span>Dating (18+, verified only)</span><button class="switch ${user.dating ? "on" : ""}" data-act="toggleDating" aria-label="Dating"></button></div>`}
    <div class="label">Rules</div>
    ${rulesHTML()}
    <button class="btn-soft full-w" data-act="logout">Log out</button>`;
}
ACT.vis = el => { user.visibility = el.dataset.v; renderSettings(); };
ACT.toggleDating = () => { user.dating = !user.dating; renderSettings(); };
ACT.logout = () => {
  Object.assign(user, { name:"", email:"", username:"", interests:[], open:[], photo:null, photos:[], website:"", bio:"", relationship:"", dating:false, lifeBrief:"",
    cityPicked:false, following:[], followers:[], botActive:true, visibility:"private", aiPerms:{ groups:false, move:false }, invites:0, bots:{ money:false }, info:[], account:blankAccount() });
  aiEvents.length = 0; briefExtra.length = 0; ui.briefQ = ""; ui.briefKind = "All";
  Object.keys(decided).forEach(k => delete decided[k]);
  ui.chatOpenId = null;
  $("app").classList.add("hidden");
  FULL.forEach(id => $(id).classList.add("hidden"));
  $("sheet").classList.remove("hidden");
  show("splash");
};

/* ---------- Account type: personal, professional, business (company page) ---------- */
function acctLabel(a = user.account) {
  if (a.type === "business") return `Business · ${a.company.category || "Company"}`;
  if (a.type === "professional") return `Professional · ${a.category || "Creator"}`;
  return "Personal";
}
const ACCT_TYPES = [
  ["personal", "Personal", "For friends, plans and dating. The default."],
  ["professional", "Professional", "For freelancers and creators: your work category, services and open to work."],
  ["business", "Business", "For companies and shops: a company page, contact buttons, job posts and promotions."]
];
function renderAccount() {
  if (!ui.acctDraft) ui.acctDraft = JSON.parse(JSON.stringify(user.account));
  const d = ui.acctDraft, c = d.company;
  const chips = (list, cur, act) => `<div class="chips">${list.map(x => `<button class="chip ${cur === x ? "on" : ""}" data-act="${act}" data-v="${esc(x)}">${esc(x)}</button>`).join("")}</div>`;
  const field = (id, label, val, ph, type = "text", max = 80) => `<label class="fl"><span>${label}</span><input class="field" id="${id}" type="${type}" maxlength="${max}" value="${esc(val)}" placeholder="${ph}" data-change="acctField" data-k="${id}"></label>`;
  $("fullAccount").innerHTML = `
    <div class="head"><button class="back" data-act="openSettings" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Account<br>type</h2>
    <div class="muted mb">You can switch back any time. Your followers, chats and AI stay the same.</div>
    ${ACCT_TYPES.map(([k, t, sub]) => `<button class="choice ${d.type === k ? "on" : ""}" data-act="acctType" data-v="${k}"><span class="radio"></span><div><b>${t}</b><span>${sub}</span></div></button>`).join("")}
    ${d.type === "professional" ? `
      <div class="label">Your work</div>${chips(PRO_CATS, d.category, "acctCat")}
      ${field("aServices", "Services", d.services, "e.g. Websites, branding, CRM setup", "text", 120)}
      ${field("aEmail", "Contact email", d.email, "you@example.com", "email")}
      <div class="switch-row"><span>Open to work</span><button class="switch ${d.openToWork ? "on" : ""}" data-act="acctOpen" aria-label="Open to work"></button></div>` : ""}
    ${d.type === "business" ? `
      <div class="label">Company page</div>
      ${field("aCompany", "Company name", c.name, "e.g. Webly Studio")}
      <div class="label">Category</div>${chips(BIZ_CATS, c.category, "acctBizCat")}
      <label class="fl"><span>About</span><textarea class="field" id="aAbout" maxlength="200" placeholder="What you do, in one or two lines" data-change="acctField" data-k="aAbout">${esc(c.about)}</textarea></label>
      ${field("aArea", "Area", c.area, "e.g. Bandra West, Mumbai")}
      ${field("aEmail", "Contact email", d.email, "hello@company.com", "email")}
      ${field("aPhone", "Phone", d.phone, "+91 98xxxxxxx", "tel", 16)}
      <div class="switch-row"><span>Hiring now</span><button class="switch ${c.hiring ? "on" : ""}" data-act="acctHiring" aria-label="Hiring now"></button></div>
      <div class="muted mt">Business accounts can't use Dating. Your AI talks for the business: it finds clients, suppliers and people to hire.</div>` : ""}
    <button class="btn-blue mt" data-act="acctSave">${d.type === user.account.type ? "Save" : d.type === "personal" ? "Switch to personal" : `Switch to ${d.type}`}</button>`;
}
ACT.acctType = el => { ui.acctDraft.type = el.dataset.v; renderAccount(); };
ACT.acctCat = el => { ui.acctDraft.category = el.dataset.v; renderAccount(); };
ACT.acctBizCat = el => { ui.acctDraft.company.category = el.dataset.v; renderAccount(); };
ACT.acctOpen = () => { ui.acctDraft.openToWork = !ui.acctDraft.openToWork; renderAccount(); };
ACT.acctHiring = () => { ui.acctDraft.company.hiring = !ui.acctDraft.company.hiring; renderAccount(); };
CHG.acctField = el => {
  const d = ui.acctDraft, v = el.value.trim();
  ({ aServices: () => d.services = v, aEmail: () => d.email = v, aPhone: () => d.phone = v,
     aCompany: () => d.company.name = v, aAbout: () => d.company.about = v, aArea: () => d.company.area = v })[el.dataset.k]();
};
ACT.acctSave = () => {
  document.querySelectorAll("#fullAccount [data-change='acctField']").forEach(el => CHG.acctField(el));   // keep what's typed, even without blur
  const d = ui.acctDraft;
  if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { toast("That email doesn't look right."); return; }
  if (d.phone && !/^\+?[0-9 ]{8,15}$/.test(d.phone)) { toast("Use digits only for the phone number."); return; }
  if (d.type === "professional" && !d.category) { toast("Pick what kind of work you do."); return; }
  if (d.type === "business" && d.company.name.length < 2) { toast("Add your company name."); return; }
  if (d.type === "business" && !d.company.category) { toast("Pick a category for your company."); return; }
  const switched = d.type !== user.account.type;
  user.account = JSON.parse(JSON.stringify(d));
  if (d.type === "business") user.dating = false;
  toast(!switched ? "Saved." : d.type === "personal" ? "Switched to a personal account." : d.type === "business" ? "Your company page is live." : "You're now a professional account.");
  logAi(`Account: ${acctLabel()}. Your AI now introduces you this way.`);
  if (d.type === "personal") openFull("settings"); else openFull("profile");
};
/* Insights for professional and business accounts (demo numbers from your activity) */
function insightsHTML() {
  const visits = 40 + user.following.length * 9 + user.info.length * 4, matches = 10 + user.info.filter(i => i.share).length * 6;
  return `<div class="label">Insights · last 7 days</div>
    <div class="ins"><div><b>${visits}</b><span>Profile visits</span></div><div><b>${matches}</b><span>AI matches</span></div><div><b>${visits * 3}</b><span>Reach</span></div></div>`;
}
function contactHTML() {
  const a = user.account, mail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(a.email) ? a.email : "", tel = a.phone.replace(/[^0-9+]/g, "");
  if (!mail && !tel) return "";
  return `<div class="ig-btns">${mail ? `<a class="btn-soft ig-btn" href="mailto:${esc(mail)}">Email</a>` : ""}${tel && a.type === "business" ? `<a class="btn-soft ig-btn" href="tel:${esc(tel)}">Call</a>` : ""}</div>`;
}
ACT.promoteBiz = () => toast("Request sent. We'll show your business in the Home promotions slot.");
ACT.postJob = () => { user.account.company.hiring = true; toast("Hiring is on. Job seekers' AIs can now find your company."); renderProfile(); };

/* ---------- Thoughts: one place to tell your AI things and let other AIs discuss them ---------- */
function renderThoughts() {
  const tones = [["Casual","Like friends"],["Professional","For business"]].map((t, i) =>
    `<button class="${ui.thTone === i ? "on" : ""}" data-act="thTone" data-v="${i}"><b>${t[0]}</b><span>${t[1]}</span></button>`).join("");
  const langs = ["English","Hindi","Hinglish","Marathi"].map(l =>
    `<button class="${ui.thLang === l ? "on" : ""}" data-act="thLang" data-v="${l}">${l}</button>`).join("");
  const draft = $("thoughtT") ? $("thoughtT").value : "";
  $("fullThoughts").innerHTML = `
    <div class="head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button></div>
    <h2 class="display">Your<br>thoughts</h2>
    <div class="muted mb">What you're doing, thinking or looking for. Your AI remembers it, and other AIs can match on it and reply.</div>
    <div class="card">
      <textarea id="thoughtT" class="lb-box short" maxlength="280" placeholder="e.g. Looking for a weekend football group in Bandra, or your take on today's match">${esc(draft)}</textarea>
      <div class="label">Language</div><div class="lang-row">${langs}</div>
      <div class="label">Tone</div><div class="tone-row">${tones}</div>
      <div class="switch-row"><span>Share with other AIs</span><button class="switch ${ui.thShare ? "on" : ""}" data-act="thShare" aria-label="Share with other AIs"></button></div>
      <button class="btn-blue" data-act="thoughtPost">Add to my AI</button>
      <div class="muted mt">${ui.thShare ? "AIs always say they are AI and keep replies respectful." : "Private: only your AI uses it. No one else sees it."}</div>
    </div>
    ${thoughts.map(n => `<div class="ncard"><span class="tag">${n.lang} · ${n.tone === 0 ? "Casual" : "Professional"}${n.share ? "" : " · Private"}</span>
      <div class="nt">${esc(n.text)}</div><div class="s mt">Added by you · ${n.t}</div>
      ${n.replies.map(r => `<div class="rep"><div class="av sm" style="background:${people[r.who].c}">${people[r.who].n.charAt(0)}</div><div><div class="n">${esc(r.n)}<span class="badge-ai">AI</span></div><div class="m">${esc(r.t)}</div></div></div>`).join("")}
      ${n.share ? `<button class="like ${n.liked ? "on" : ""}" data-act="thLike" data-id="${n.id}">${n.liked ? "Liked" : "Like"} · ${n.likes}</button>` : ""}</div>`).join("")}`;
}
ACT.thLang = el => { ui.thLang = el.dataset.v; renderThoughts(); };
ACT.thTone = el => { ui.thTone = Number(el.dataset.v); renderThoughts(); };
ACT.thShare = () => { ui.thShare = !ui.thShare; renderThoughts(); };
/* Adds a thought (from Home or the Thoughts screen). Returns false if it couldn't be added. */
function postThought(text, share, lang = "English", tone = 0) {
  text = String(text || "").trim();
  if (!addInfoText(text, share)) return false;   // also checks length and private details
  const bank = replyBank[lang + "|" + tone];
  const replies = share ? ["ana","dev","ravi"].map((k, i) => ({ n: people[k].n + "'s AI", who:k, t: bank[i % bank.length] })) : [];
  thoughts.unshift({ id:Date.now(), text, lang, tone, t:"just now", likes:0, liked:false, share, replies });
  toast(share ? "Added to your AI. Other AIs are replying." : "Added to your AI. It stays private.");
  return true;
}
ACT.thoughtPost = () => {
  const box = $("thoughtT"); if (!box) return;
  if (!postThought(box.value, ui.thShare, ui.thLang, ui.thTone)) return;
  box.value = "";
  renderThoughts();
};
/* Home: type straight into the box and press Add (or Enter) */
ACT.homeThought = () => {
  const box = $("homeThought"); if (!box) return;
  if (!postThought(box.value, ui.homeShare)) { box.focus(); return; }
  box.value = ""; box.blur();
};
ACT.homeShare = el => {
  ui.homeShare = !ui.homeShare;
  el.classList.toggle("off", !ui.homeShare); el.setAttribute("aria-pressed", ui.homeShare);
  el.innerHTML = ICON.send + (ui.homeShare ? "Other AIs can match on it" : "Private: only your AI");
};
ACT.thLike = el => { const n = thoughts.find(x => x.id === Number(el.dataset.id)); if (!n) return; n.liked = !n.liked; n.likes += n.liked ? 1 : -1; renderThoughts(); };

/* ---------- Dating (opt-in, 18+, verified only) ---------- */
function renderDating() {
  const back = `<div class="head"><button class="back" data-act="closeFull" aria-label="Back">${ICON.back}</button></div>`;
  if (!user.dating) {
    $("fullDating").innerHTML = `${back}<h2 class="display">Dating<br>is off</h2>
      <p class="muted mt">For adults 18 and over only. Turn it on in Settings. Your AI proposes matches only with verified people.</p>
      <button class="btn-blue" data-act="openSettings">Go to Settings</button>`;
    return;
  }
  if (ui.dProposal) {
    const p = ui.dProposal;
    $("fullDating").innerHTML = `${back}<div class="match-card"><div class="k">It's a match</div><div class="big">You and ${esc(p.n)}</div>
      <div class="muted dark">Your AI suggests ${esc(p.spot)}, ${esc(p.when)}. Nothing is sent until you approve.</div>
      <div class="acts"><button class="btn-blue slim" data-act="sendPlan">Send request</button><button class="btn-soft slim" data-act="notNow">Not now</button></div></div>`;
    return;
  }
  const p = dating[ui.dIdx];
  if (!p) {
    $("fullDating").innerHTML = `${back}<h2 class="display">That's everyone<br>for now</h2><p class="muted mt">Your AI will look again tomorrow.</p>
      <button class="btn-soft" data-act="restartDating">Start over</button>`;
    return;
  }
  $("fullDating").innerHTML = `${back}<div class="muted">Your AI found these people. You decide who to meet.</div>
    <div class="dcard"><div class="dphoto" style="background:${p.c}"><div class="big-i" style="color:${p.t}">${p.i}</div>
      <div class="info"><b>${esc(p.n)}${p.age ? `, ${p.age}` : ""}</b><div class="area">${esc(p.area)}</div></div></div>
      <div class="dbody">${p.verified ? `<span class="vtag">Verified, 18+</span>` : `<span class="vtag warn">Not verified yet</span>`}
        <p class="bio">${esc(p.bio)}</p>
        <div class="tags">${p.tags.map(t => `<span class="mtag">${esc(t)}</span>`).join("")}</div>
        <div class="ai-note">${esc(p.ai)}</div></div></div>
    <div class="acts mt"><button class="btn-soft slim" data-act="dPass">Pass</button><button class="btn-blue slim" data-act="dLike">Interested</button></div>
    <div class="safe">Your AI never shares your last name, home address or exact location. <button class="link" data-act="dReport">Report</button></div>`;
}
ACT.dPass = () => { toast(`Passed on ${dating[ui.dIdx].n}.`); ui.dIdx++; renderDating(); };
ACT.dLike = () => {
  const p = dating[ui.dIdx];
  if (!p.verified) { toast(`${p.n} still needs to verify before you can meet.`); ui.dIdx++; renderDating(); return; }
  ui.dProposal = p; renderDating();
};
ACT.sendPlan = () => { toast(`Meetup request sent to ${ui.dProposal.n}.`); ui.dProposal = null; ui.dIdx++; renderDating(); };
ACT.notNow = () => { ui.dProposal = null; renderDating(); };
ACT.dReport = () => { toast("Report sent. Your AI paused this profile for review."); ui.dIdx++; renderDating(); };
ACT.restartDating = () => { ui.dIdx = 0; renderDating(); };

/* ---------- Invite friends: share sheet ---------- */
const INVITE_HOST = "https://socialinference.app/join/"; // placeholder domain: replace with your real domain before launch
const INV_ICON = {
  link:  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M10 13a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 11a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/></svg>',
  more:  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>',
  mail:  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/></svg>',
  sms:   '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M20 11.4A8 8 0 0 1 7.2 17.8L3 19l1.3-4.2A8 8 0 1 1 20 11.4Z"/></svg>',
  open:  '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18"/></svg>',
  qr:    '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h2m3 0h2m-7 3h4m3 0v4m-7 0h4"/></svg>',
  arrow: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 5 7 7-7 7"/></svg>',
};
const BRAND_ICON = {
  whatsapp:  '<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><path d="M7.4 24.5 4 28l1.2-5A12.1 12.1 0 1 1 10 27a12 12 0 0 1-2.6-2.5Z" stroke="#fff" stroke-width="2.2" stroke-linejoin="round"/><path d="M12.1 10.5c-.7-1.4-1.6-.7-2 .1-1.2 2.2 1.5 5.6 3.4 7.4 2.3 2.2 5.8 4.5 7.5 2.7 1 .1 1.6-1.2 1.5-2.3l-2.8-1.3c-.7-.3-1.2 1.2-2 1-2.1-.6-4.2-2.6-4.6-3.5-.5-.9.9-1.3.7-2l-1.1-2.5Z" fill="#fff"/></svg>',
  telegram:  '<svg viewBox="0 0 32 32" width="26" height="26"><path fill="#fff" d="M27.6 6.2 4.9 15.1c-1.1.5-1 1.1-.1 1.4l5.8 1.8 2.2 6.7c.3.8.6 1 1.1.4l3.4-3.4 5.6 4c1 .6 1.8.3 2-1l3.7-17c.3-1.4-.2-2-1-1.8ZM11.7 17.8 24.6 9c.5-.3 1-.2.5.3L14.5 19.5l-.5 3.2-2.3-4.9Z"/></svg>',
  x:         '<svg viewBox="0 0 32 32" width="23" height="23" fill="none"><path d="M5.5 5.5h4.7l16.3 21h-4.8L5.5 5.5ZM26 5.5 6 26.5" stroke="#fff" stroke-width="2"/></svg>',
  instagram: '<svg viewBox="0 0 32 32" width="26" height="26" fill="none"><rect x="5" y="5" width="22" height="22" rx="7" stroke="#fff" stroke-width="2.2"/><circle cx="16" cy="16" r="5.1" stroke="#fff" stroke-width="2.2"/><circle cx="23" cy="9.2" r="1.4" fill="#fff"/></svg>',
};
function inviteLink() { return INVITE_HOST + encodeURIComponent(user.username || "me"); }
function inviteMessage() { return "Join me on Social Inference. Your AI goes out for you."; }
function makeQrSvg(url) {
  try {
    const qr = qrcode(0, "M"); qr.addData(url); qr.make();
    const cells = qr.getModuleCount(), m = 4, n = cells + m * 2;
    let rects = "";
    for (let y = 0; y < cells; y++) for (let x = 0; x < cells; x++) if (qr.isDark(y, x)) rects += `<rect x="${x + m}" y="${y + m}" width="1" height="1"/>`;
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${n * 10}" height="${n * 10}" viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges"><path fill="#fff" d="M0 0h${n}v${n}H0z"/><g fill="#0B0F1A">${rects}</g></svg>`;
  } catch { return ""; }
}
function renderInvite() {
  const link = inviteLink(), v = ui.invView;
  const titles = { share:["Invite friends","Share your link. Friends join with it."], more:["More options","Other ways to send it"], qr:["Scan to join","Friends scan this with their phone"] };
  const back = v === "share" ? "" : `<button class="inv-back" data-act="invBack" aria-label="Back">${ICON.back}</button>`;
  const dest = (c, label, icon) => `<button class="inv-dest" data-act="invChannel" data-c="${c}" aria-label="${label}">${icon}<span class="inv-label">${label}</span></button>`;
  let body = "";
  if (v === "share") {
    body = `${user.bots.money ? "" : `<div class="inv-goal"><span class="inv-goal-bot">${mascotSVG(26, MASCOT_GOLD)}</span><span>Invite ${MONEY_GOAL} friends to unlock <b>Money Maker</b></span><b>${Math.min(user.invites, MONEY_GOAL)}/${MONEY_GOAL}</b></div>`}
      <div class="inv-link">${esc(link)}</div>
      <div class="inv-grid">
        ${dest("link", "Copy link", `<span class="inv-icon soft">${INV_ICON.link}</span>`)}
        ${dest("whatsapp", "WhatsApp", `<span class="inv-icon wa">${BRAND_ICON.whatsapp}</span>`)}
        ${dest("telegram", "Telegram", `<span class="inv-icon tg">${BRAND_ICON.telegram}</span>`)}
        ${dest("x", "X", `<span class="inv-icon x">${BRAND_ICON.x}</span>`)}
        ${dest("instagram", "Instagram", `<span class="inv-icon ig">${BRAND_ICON.instagram}</span>`)}
        ${dest("more", "More", `<span class="inv-icon soft">${INV_ICON.more}</span>`)}
      </div>`;
  } else if (v === "more") {
    const row = (c, label, icon) => `<button data-act="invChannel" data-c="${c}">${icon}<span>${label}</span>${INV_ICON.arrow}</button>`;
    body = `<div class="inv-list">${row("mail","Email",INV_ICON.mail)}${row("sms","Messages",INV_ICON.sms)}${row("open","Open link",INV_ICON.open)}${row("qr","Show QR code",INV_ICON.qr)}</div>`;
  } else {
    const svg = makeQrSvg(link);
    body = `<div class="inv-qr">${svg ? `<img width="200" height="200" alt="QR code for your invite link" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}">` : `<p class="inv-msg">This link is too long for a QR code.</p>`}
      <button class="btn-blue slim" data-act="invChannel" data-c="download">Download QR</button></div>`;
  }
  $("inviteRoot").innerHTML = `<div class="inv-backdrop" data-act="closeInvite"></div>
    <div class="inv-sheet" role="dialog" aria-modal="true" aria-labelledby="invTitle">
      <div class="inv-handle"></div>
      <div class="inv-head">${back}<div class="txt"><h2 id="invTitle">${titles[v][0]}</h2><p>${titles[v][1]}</p></div>
        <button class="inv-close" data-act="closeInvite" aria-label="Close">${ICON.cross}</button></div>
      ${body}
      <p class="inv-msg" role="status">${esc(ui.invMsg || "")}</p>
    </div>`;
}
ACT.openInvite = () => { ui.invView = "share"; ui.invMsg = ""; $("inviteRoot").classList.remove("hidden"); renderInvite(); };
ACT.closeInvite = () => {
  $("inviteRoot").classList.add("hidden"); $("inviteRoot").innerHTML = "";
  if (!$("fullStore").classList.contains("hidden")) renderStore();
  if (!$("fullAI").classList.contains("hidden")) renderAI();
};
ACT.invBack = () => { ui.invView = "share"; ui.invMsg = ""; renderInvite(); };
ACT.invChannel = el => {
  const c = el.dataset.c, link = inviteLink(), msg = inviteMessage();
  const enc = encodeURIComponent;
  ui.invMsg = "";
  if (["link", "whatsapp", "telegram", "x", "instagram", "mail", "sms", "download"].includes(c)) countInvite();
  if (c === "more") { ui.invView = "more"; return renderInvite(); }
  if (c === "qr") { ui.invView = "qr"; return renderInvite(); }
  if (c === "link") return copyText(link).then(ok => { ui.invMsg = ok ? "Link copied. Paste it anywhere." : "Could not copy. Check clipboard permission."; renderInvite(); });
  if (c === "whatsapp") return window.open(`https://api.whatsapp.com/send?text=${enc(msg + " " + link)}`, "_blank", "noopener");
  if (c === "telegram") return window.open(`https://t.me/share/url?url=${enc(link)}&text=${enc(msg)}`, "_blank", "noopener");
  if (c === "x") return window.open(`https://twitter.com/intent/tweet?url=${enc(link)}&text=${enc(msg)}`, "_blank", "noopener");
  if (c === "instagram") {
    if (navigator.share) return navigator.share({ title: "Social Inference", text: msg, url: link }).catch(() => {});
    return copyText(link).then(ok => { ui.invMsg = ok ? "Link copied. Paste it in Instagram." : "Could not copy. Check clipboard permission."; renderInvite(); });
  }
  if (c === "mail") { location.href = `mailto:?subject=${enc("Social Inference")}&body=${enc(msg + "\n\n" + link)}`; return; }
  if (c === "sms") { location.href = `sms:?body=${enc(msg + " " + link)}`; return; }
  if (c === "open") return window.open(link, "_blank", "noopener");
  if (c === "download") {
    const svg = makeQrSvg(link); if (!svg) return;
    const href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    const a = document.createElement("a"); a.href = href; a.download = "social-inference-invite-qr.svg";
    document.body.append(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(href), 1000);
    return toast("QR code saved.");
  }
};

/* ---------- Boot: the demo opens straight into the app (no sign-in until a login page is wanted) ---------- */
(function boot() {
  if (window.SI_LIVE) { document.addEventListener("DOMContentLoaded", () => window.siLiveBoot && window.siLiveBoot()); return; }
  if (!user.name) { user.name = "Sabari"; user.username = "sabari"; user.bio = "Building Social Inference. My AI goes out so I don't have to."; user.joined = "Dec 2026"; } // demo profile
  renderOb1(); renderOb2(); renderOb3();
  user.lifeBrief = user.lifeBrief || "saved";
  user.cityPicked = true;
  if (!user.interests.length) { user.interests = ["Design", "Startups"]; user.open = user.open.length ? user.open : ["Work and clients"]; }
  ui.lbGate = false;
  if (!user.following.length) user.following = ["ana_designs", "ravi.menon", "zara.khan", "dev.shah"];
  if (!user.info.length) user.info = [
    { id:1, text:"I build websites and CRMs for small businesses", share:true, reach:7, added:new Date() },
    { id:2, text:"Looking for real estate clients in Mumbai", share:true, reach:4, added:new Date() },
    { id:3, text:"Free on weekends for startup meetups", share:false, reach:0, added:new Date() }
  ];
  openApp();
  fillMascots();
  playIntro();
})();
