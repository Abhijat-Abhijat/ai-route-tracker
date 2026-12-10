{
const {P, FIN, L, CFIN, C, SFIN, S, FFIN, F} = window.PLAN;
const JOBS = window.JOBS, SPRINT = window.DAYS, LONG = window.LONG_DAYS || [], DAYS = [...SPRINT, ...LONG], FEED = window.FEED || {updated: "", jobs: []};
const STATUSES = ["Not applied", "Applied", "Messaged", "Followed up", "Interview", "Offer", "Rejected", "Closed"];
const KEY = "routeTracker.v1";
const app = document.getElementById("app");

// state: one object in localStorage; every write goes through save()
// jobs[id].log: date each status was first set; doneOn["date:k"]: date a day task was ticked
// ivs: interview log; rev[url]: LeetCode revision {n: name, src: "date:m", s: stage 0-3 (3 = learned), due}
// offers: [{id, at (date added), company, fixed, variable (LPA), bonus (₹), mode, buyout, learn 1-5, by (date), notes}]
// proof: [{id, type, title, url, date, shows}]; pay: [{id, date, lpa}] actual pay over time; reviews["YYYY-MM"]: {moved, stalled, cut, focus}
// backupAt: date of the last downloaded backup file
const blank = () => ({day: {}, steps: {}, done: [], cdone: [], jobs: {}, doneOn: {}, ivs: [], rev: {}, offers: [], proof: [], pay: [], reviews: {}});
let st;
try { st = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || "{}")); } catch (e) { st = blank(); }
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { toast("Couldn't save: storage is full or blocked"); } };

const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"}[c]));
const pad = n => String(n).padStart(2, "0");
const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // local date, never toISOString
const parse = s => { const [y, m, d] = s.split("-").map(Number); return new Date(y, m - 1, d); };
const fmt = (s, o) => parse(s).toLocaleDateString("en-IN", o || {weekday: "short", day: "numeric", month: "short"});
const todayIso = () => iso(new Date());
const dayIdx = s => DAYS.findIndex(d => d.date === s);
const clampDay = s => s < DAYS[0].date ? DAYS[0].date : s > DAYS.at(-1).date ? DAYS.at(-1).date : s;
const jobById = Object.fromEntries([...FEED.jobs, ...JOBS].map(j => [j.id, j]));
const downloadBackup = () => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], {type: "application/json"}));
  a.download = `route-tracker-backup-${todayIso()}.json`; document.body.append(a); a.click(); a.remove();
  st.backupAt = todayIso(); save(); toast("Backup saved to your Downloads folder");
};
const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
// follow up 5 days after you applied or messaged; jobs without a logged date fall back to the plan's follow-up date
const followDue = id => { const s = jstatus(id), at = ((st.jobs[id] || {}).log || {})[s]; return ["Applied", "Messaged"].includes(s) && (at ? addDays(at, 5) : jobById[id].follow || "9999") <= todayIso(); };
const jobChip = j => `<div class="jobchip"><a class="mono" href="${JOBS.includes(j) ? `#jobs/${j.id}">${j.id}` : `#jobs/feed">Feed`}</a><span>${esc(j.company.replace(/ \(client.*\)/, ""))}</span><a class="btn ghost" style="min-height:36px;padding:0 8px" href="${esc(j.url)}" target="_blank" rel="noopener" aria-label="Open ${esc(j.company)} posting">${I.out}</a>${statusSelect(j.id)}</div>`;
const jstatus = id => (st.jobs[id] && st.jobs[id].status) || "Not applied";

const t = document.getElementById("toast"); let tt;
const toast = msg => { t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), 2200); };

const I = {
  left: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>',
  right: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>',
  out: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v6H4V6h6"/></svg>',
  copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><rect x="8" y="8" width="12" height="12"/><path d="M4 16V4h12"/></svg>',
  mail: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path d="M3 5h18v14H3zM3 6l9 7 9-7"/></svg>',
};

// day tasks: which of morning / evening / outreach exist for a day
const tasksOf = d => [["m", "Morning", "90 min", d.morning], ["e", "Evening", "2 h", d.evening], ["o", "Outreach", "", d.outreach]].filter(x => x[3]);
// st.day[date][k]: true = done, "skip" = skipped (leaves the queue but doesn't count as done)
// rolling queue per track: the oldest unchecked task, so missed ones carry over and finishing early pulls the next one in
const nextTask = k => { const d = DAYS.find(x => tasksOf(x).some(t => t[0] === k) && !(st.day[x.date] || {})[k]); return d && tasksOf(d).find(t => t[0] === k).concat(d.date); };
const dayState = d => { const ts = tasksOf(d), ck = st.day[d.date] || {}; const n = ts.filter(x => ck[x[0]] === true).length; return {n, of: ts.length, full: ts.length && n === ts.length}; };

// turn plan references in task text into links: Level N, S/F drills, career stages, job ids
const STAGE = {A: "cA", A2: "cA2", Q: "cQ", B: "cB", C: "cC", D: "cD", E: "cE"};
const linkify = text => esc(text)
  .replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (m, t, u) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
  .replace(/\bLevel (\d{1,2})\b/g, (m, n) => `<a href="#route/l${n}">${m}</a>`)
  .replace(/\b(?:Skill drill |Fundamentals )?\b([SF]\d{1,2})\b/g, (m, id) => `<a href="#route/s${id}">${m}</a>`)
  .replace(/\bCareer (A2|A|Q|B|C|D|E)\b/g, (m, id) => `<a href="#route/${STAGE[id]}">${m}</a>`)
  .replace(/\b(J\d{3})\b/g, (m, id) => jobById[id] ? `<a href="#jobs/${id}">${id}</a>` : m);

const statusSelect = (id, cls = "select") => `<label class="vh" for="st-${id}">Status of ${id}</label><select class="${cls}" id="st-${id}" data-job="${id}">${STATUSES.map(s => `<option${s === jstatus(id) ? " selected" : ""}>${s}</option>`).join("")}</select>`;

// ---------- Today ----------
function streak() {
  let n = 0, i = dayIdx(clampDay(todayIso()));
  if (i >= 0 && !dayState(DAYS[i]).full) i--; // today still in progress doesn't break the streak
  for (; i >= 0 && dayState(DAYS[i]).full; i--) n++;
  return n;
}
// this week (Monday to today): what moves offers, against weekly targets
const TARGETS = [["Applications", 15], ["Replies", 2], ["Interviews", 1], ["LeetCode problems", 14]];
function weekScore() {
  const today = todayIso(), d = parse(today), mon = addDays(today, -((d.getDay() + 6) % 7)), wk = s => s && s >= mon && s <= today;
  const logs = Object.values(st.jobs).map(j => j.log || {}), first = (l, ks) => ks.map(k => l[k]).filter(Boolean).sort()[0];
  const lc = Object.entries(st.doneOn).filter(([key, on]) => key.endsWith(":m") && wk(on)).reduce((n, [key]) => n + ((DAYS[dayIdx(key.slice(0, 10))] || {morning: ""}).morning.match(/leetcode\.com\/problems|neetcode\.io\/problems/g) || []).length, 0);
  const sent = logs.filter(l => first(l, ["Applied", "Messaged"])), replied = logs.filter(l => first(l, ["Interview", "Offer", "Rejected"]));
  return {mon, total: sent.length, replies: replied.length, n: [sent.filter(l => wk(first(l, ["Applied", "Messaged"]))).length, replied.filter(l => wk(first(l, ["Interview", "Offer", "Rejected"]))).length, logs.filter(l => wk(l.Interview)).length, lc]};
}
// spaced revision: a ticked morning task's problems come back 3, 7 and 21 days later
const GAPS = [3, 7, 21], PROB = /\[([^\]]+)\]\((https:\/\/(?:leetcode\.com|neetcode\.io)\/problems\/[^)\s]+)\)/g;
function queueRevision(date, on) {
  const src = date + ":m", text = (DAYS[dayIdx(date)] || {}).morning || "";
  for (const [, n, u] of text.matchAll(PROB)) {
    if (on && !st.rev[u]) st.rev[u] = {n, src, s: 0, due: addDays(todayIso(), GAPS[0])};
    if (!on && st.rev[u] && st.rev[u].src === src && st.rev[u].s === 0) delete st.rev[u];
  }
}
const revDue = () => Object.entries(st.rev).filter(([, r]) => r.s < GAPS.length && r.due <= todayIso()).sort((a, b) => a[1].due < b[1].due ? -1 : 1);

// ---------- small wins: tops each day up to 10 todos. Fresh news, a classic read, nudges from your numbers, rotating habits ----------
// ticks live in st.day[date] under "r:<url>" (reads) and "h:<text start>" (habits); dayState ignores them, so the streak still means the big 3
const HABITS = [
  "LinkedIn post, 4 lines: one thing you learned this week, one thing that broke, one link. Then close the app.",
  "Leave one useful comment (a question or an extra fact, never just \"Great post\") on a post by an AI engineer at a company you want.",
  "Send one connection request with a note to an engineer at a target company (<a href=\"#route/tpl0\">copy template 1</a>).",
  "Skim the titles on <a href=\"https://huggingface.co/papers\" target=\"_blank\" rel=\"noopener\">Hugging Face daily papers</a>. Read one abstract and write one line on what it does.",
  "Open <a href=\"https://simonwillison.net/\" target=\"_blank\" rel=\"noopener\">Simon Willison's blog</a>, read the newest post, try one thing it links.",
  "Push one commit to your project, even a README fix. Recruiters do look at the green squares.",
  "Learning log, 3 lines: what you did today, what broke, what you'd tell a junior. These become interview stories.",
  "Explain one idea out loud for 2 minutes as if in an interview (RAG, embeddings, attention, evals). Record it on your phone and listen once.",
  "One LeetCode Easy, 15-minute timer, no hints. Speak your approach out loud before you type.",
  "Write one STAR answer (situation, task, action, result) for: \"Tell me about a hard bug you fixed.\"",
  "Edit one line of your Naukri profile so it shows as updated today. Recruiters sort by recently active.",
  "Read the engineering blog of one target company. Note one thing you could mention in their interview.",
  "Read the newest post on the <a href=\"https://www.anthropic.com/engineering\" target=\"_blank\" rel=\"noopener\">Anthropic engineering blog</a>, first section only.",
  "15 minutes with one model feature you haven't used (tool calls, structured output, streaming) in a scratch file.",
  "Save one remote AI job you'd want in 2 years. Write down the skills it asks for that you don't have yet.",
  "Tidy one pinned repo: a screenshot or GIF, how to run it, and what you learned, at the top of the README.",
  "Add one eval case to your project: an input, the expected output, and a check that runs.",
  "Look up one remote company that pays in USD on <a href=\"https://www.levels.fyi/\" target=\"_blank\" rel=\"noopener\">levels.fyi</a>. Note the band for your level and the next one.",
  "20-minute walk, phone in your pocket. A fresh head solves more problems than an extra hour.",
  "Screens off 30 minutes before bed tonight. Sleep is when today's revision sticks.",
  "Read one paragraph of an English article aloud, record it, listen back. Calm, slow speech wins interviews.",
  "Reply to every recruiter message within a day, even with a polite no. They remember who replied.",
  "Read the intro of one <a href=\"https://www.latent.space/\" target=\"_blank\" rel=\"noopener\">Latent Space</a> post or listen to 15 minutes of an episode.",
  "Read one system design case on the <a href=\"https://blog.bytebytego.com/\" target=\"_blank\" rel=\"noopener\">ByteByteGo blog</a>. Draw the boxes from memory after.",
  "Add one number to NUMBERS.md: latency you cut, users served, money or hours saved.",
  "Write down what you spent today. Savings let you wait for the right offer instead of the first one.",
];
const TIPS = [
  "Apply within 48 hours of a posting going up: early applicants get read, late ones get filtered.",
  "A referral is worth about 10 cold applications. One message to an engineer beats ten Easy Apply clicks.",
  "Never say a number first. \"I'm looking for a fair offer for the role, what's the budgeted range?\"",
  "In every interview answer, say a number: how many users, how fast, how much money.",
  "Stuck on a LeetCode problem for 25 minutes? Read the solution, close it, and write it again tomorrow.",
  "Remote companies hire people who write clearly. Short, specific messages are a skill they test from the first email.",
  "Recruiters skim a resume for about 7 seconds. Put your best project and its number in the top third.",
  "\"I don't know, but here's how I'd find out\" is a good interview answer. Guessing is a bad one.",
  "A counter-offer from your current company is almost never worth taking. Decide before you resign.",
  "Ship small things often. One working demo beats a half-finished big project.",
  "Before each interview, read the company's last 3 blog posts or launches and ask about one of them.",
  "Get every offer in writing before you resign. A verbal offer is not an offer.",
  "If a role says \"5+ years\" and you match 70% of the rest, apply anyway.",
  "Rejection is information. Log the weak spot in Interviews and fix that one thing next.",
];
const CLASSICS = [
  ["Building effective agents (Anthropic)", "https://www.anthropic.com/engineering/building-effective-agents"],
  ["Your AI product needs evals (Hamel Husain)", "https://hamel.dev/blog/posts/evals/"],
  ["Patterns for building LLM-based systems (Eugene Yan)", "https://eugeneyan.com/writing/llm-patterns/"],
  ["What we learned from a year of building with LLMs", "https://applied-llms.org/"],
  ["Contextual retrieval (Anthropic)", "https://www.anthropic.com/news/contextual-retrieval"],
  ["Building a generative AI platform (Chip Huyen)", "https://huyenchip.com/2024/07/25/genai-platform.html"],
  ["LLM powered autonomous agents (Lilian Weng)", "https://lilianweng.github.io/posts/2023-06-23-agent/"],
  ["The illustrated transformer (Jay Alammar)", "https://jalammar.github.io/illustrated-transformer/"],
  ["Prompt injection, the series (Simon Willison)", "https://simonwillison.net/series/prompt-injection/"],
  ["Salary negotiation: make more money, be more valued (Patrick McKenzie)", "https://www.kalzumeus.com/2012/01/23/salary-negotiation/"],
];
const dayNum = s => Math.round(parse(s) / 864e5);
const rot = (arr, start, n) => Array.from({length: Math.min(n, arr.length)}, (_, j) => arr[(start + j) % arr.length]);
function smallWins(date, room, ws) {
  const n = dayNum(date), ticks = st.day[date] || {};
  const readElsewhere = new Set(Object.entries(st.day).flatMap(([dt, c]) => dt === date ? [] : Object.keys(c).filter(k => k[0] === "r" && c[k]).map(k => k.slice(2))));
  const link = (t, u) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(t)}</a>`;
  const out = [];
  const news = (FEED.reads || []).find(r => !readElsewhere.has(r.url));
  if (news) out.push(["r:" + news.url, `News: read ${link(news.title, news.url)} <small>(${news.points} points, <a href="${esc(news.hn)}" target="_blank" rel="noopener">discussion</a>)</small>. Ask yourself: does this change what I should build or learn?`]);
  const left = CLASSICS.filter(([, u]) => !readElsewhere.has(u)), cl = left[n % (left.length || 1)];
  if (cl) out.push(["r:" + cl[1], `Deep read, 20 minutes: ${link(...cl)}. Write 3 bullet notes you could repeat in an interview.`]);
  if (date === todayIso()) { // nudges from your own numbers only make sense for today
    const pace = Math.ceil(TARGETS[0][1] * ((parse(date).getDay() + 6) % 7 + 1) / 7);
    if (ws.n[0] < pace) out.push(["h:apply", `You're at ${ws.n[0]} of ${TARGETS[0][1]} applications this week, ${pace - ws.n[0]} behind pace. Send ${Math.min(3, pace - ws.n[0])} today from the <a href="#jobs/feed">live feed</a> or <a href="#jobs">plan list</a>.`]);
    const fresh = FEED.jobs.filter(j => j.seen === date).length;
    if (fresh) out.push(["h:feed", `${fresh} new role${fresh > 1 ? "s" : ""} in the <a href="#jobs/feed">live feed</a> today. Open each, apply to any that fit within 48 hours.`]);
  }
  out.push(...rot(HABITS, n * 5, Math.max(0, room - out.length)).map(h => ["h:" + h.replace(/<[^>]+>/g, "").slice(0, 30), h]));
  return out.slice(0, Math.max(room, 2)).map(([k, html]) => ({k, html, on: ticks[k] === true}));
}

function viewToday(date) {
  const queue = !date, today = clampDay(todayIso()); date = clampDay(date || today);
  const i = dayIdx(date), d = DAYS[i], ds = dayState(d);
  const list = queue ? ["m", "e", "o"].map(nextTask).filter(Boolean) : tasksOf(d).map(t => t.concat(date));
  const before = todayIso() < DAYS[0].date, after = todayIso() > DAYS.at(-1).date;
  const daysFull = DAYS.filter(x => x.date <= today && dayState(x).full).length;
  const applied = JOBS.filter(j => !["Not applied", "Closed"].includes(jstatus(j.id))).length;
  const interviews = JOBS.filter(j => ["Interview", "Offer"].includes(jstatus(j.id))).length;
  const offers = JOBS.filter(j => jstatus(j.id) === "Offer").length;
  const plan = i < SPRINT.length ? SPRINT : LONG, planFull = plan.filter(x => x.date <= today && dayState(x).full).length;
  const left = Math.max(0, Math.round((parse(plan.at(-1).date) - parse(todayIso())) / 864e5));
  const lastMonth = prevMonth(todayIso().slice(0, 7)), reviewDue = queue && +todayIso().slice(8) <= 7 && lastMonth >= DAYS[0].date.slice(0, 7) && !st.reviews[lastMonth], focus = (st.reviews[lastMonth] || {}).focus;
  const hasData = Object.keys(st.day).length || Object.keys(st.jobs).length || st.ivs.length || st.offers.length || st.proof.length || st.pay.length;
  const backupDue = queue && hasData && (!st.backupAt || addDays(st.backupAt, 7) <= todayIso());
  const revs = queue ? revDue() : [], weak = st.ivs.filter(v => v.weak).slice(-3).reverse();
  const fups = queue ? Object.keys(st.jobs).filter(id => jobById[id] && followDue(id)).map(id => jobById[id]) : [], ws = weekScore();
  const wins = smallWins(date, 10 - list.length, ws);
  const tasks = list.map(([k, name, dur, text, src]) => { const v = (st.day[src] || {})[k], on = v === true, ids = k === "o" ? [...new Set(text.match(/J\d{3}/g) || [])] : []; return `
    <section class="box pad task${on ? " done" : ""}" aria-labelledby="t-${k}">
      <input type="checkbox" class="ck" id="ck-${k}" data-day="${src}" data-k="${k}"${on ? " checked" : ""} aria-describedby="t-${k}">
      <div>
        <h3 id="t-${k}"><label for="ck-${k}">${name}</label>${dur ? `<small>${dur}</small>` : ""}${src !== date ? `<small>${src < date ? "carried over from" : "ahead: planned for"} ${esc(fmt(src))}</small>` : ""}${v === "skip" ? "<small>skipped</small>" : ""}</h3>
        <p>${linkify(text)}</p>
        ${on ? "" : `<button type="button" class="btn ghost" style="min-height:36px;margin-top:8px" data-skip="${src}" data-k="${k}">${v === "skip" ? "Unskip" : "Skip"}</button>`}
        ${ids.length ? `<div class="jobchips">${ids.filter(id => jobById[id]).map(id => jobChip(jobById[id])).join("")}</div>` : ""}
      </div>
    </section>`; }).join("");
  app.innerHTML = `
  <div class="today">
    <div class="stack">
      <div class="dayhead">
        <h1>${esc(fmt(date, {weekday: "short"}))} ${esc(fmt(date, {day: "numeric", month: "short"}))}</h1>
        <p class="meta">${d.phase ? `Long plan · ${esc(d.phase)} · Week ${d.week}` : `Day ${i + 1} of ${SPRINT.length} · Week ${d.week} of 13`}${date === today ? " · today" : ""}</p>
        ${ds.full ? `<div class="stamp${ds.full ? " go" : ""}" aria-hidden="true">DONE</div>` : ""}
        <div class="nav2">
          <a class="btn" href="#day/${DAYS[Math.max(0, i - 1)].date}"${i === 0 ? ' aria-disabled="true"' : ""}>${I.left}Previous day</a>
          ${date !== today ? `<a class="btn ink" href="#today">Back to today</a>` : ""}
          <a class="btn" href="#day/${DAYS[Math.min(DAYS.length - 1, i + 1)].date}">Next day${I.right}</a>
        </div>
      </div>
      ${before ? `<p class="box pad">The sprint starts ${esc(fmt(DAYS[0].date))}. Here's day 1.</p>` : ""}
      ${after ? `<p class="box pad">This is the last day of the long plan. If the ₹2 Cr offer isn't signed yet, keep running <a href="#route/cE">Stage E</a>'s weekly system.</p>` : ""}
      ${backupDue ? `<section class="box pad stack"><h3>Weekly backup</h3><p>Your progress lives only in this browser. ${st.backupAt ? `Last backup: ${esc(fmt(st.backupAt))}.` : "You haven't made a backup yet."} One click saves a file to your Downloads folder.</p><p><button type="button" class="btn lime" data-backup="1">Download backup now</button></p></section>` : ""}
      ${reviewDue ? `<section class="box pad stack"><h3>Monthly review: ${esc(monthName(lastMonth))}</h3><p>Ten minutes: what moved, what stalled, what to cut, and one focus for this month. Then paste it to Claude to adjust the plan.</p><p><a class="btn lime" href="#growth/review">Write the review</a></p></section>` : ""}
      ${tasks || `<p class="empty">Nothing planned for this day.</p>`}
      <section class="box pad stack" aria-labelledby="sw-h"><h3 id="sw-h">Small wins <small class="note mono">${wins.filter(w => w.on).length} of ${wins.length} · 5 to 20 min each</small></h3>
        <ol class="steps">${wins.map((w, j) => `<li class="${w.on ? "on" : ""}"><input type="checkbox" class="ck sm" id="sw-${j}" data-x="${date}" data-k="${esc(w.k)}" aria-label="Small win ${j + 1} done"${w.on ? " checked" : ""}><span>${w.html}</span></li>`).join("")}</ol>
      </section>
      ${revs.length ? `<section class="box pad stack" aria-labelledby="rv-h"><h3 id="rv-h">Revision due (${revs.length})</h3>
        <p class="note">Solve each again from a blank editor, no peeking. Got it: it comes back later. Couldn't: it comes back in 3 days.</p>
        <ul class="plain">${revs.slice(0, 5).map(([u, r]) => `<li class="row" style="justify-content:space-between"><span><a href="${esc(u)}" target="_blank" rel="noopener">${esc(r.n)}</a> <small class="note mono">round ${r.s + 1} of ${GAPS.length}</small></span>
          <span class="row"><button type="button" class="btn lime" style="min-height:36px" data-rev="${esc(u)}" data-ok="1">Got it</button><button type="button" class="btn ghost" style="min-height:36px" data-rev="${esc(u)}" data-ok="">Couldn't</button></span></li>`).join("")}</ul>
        ${revs.length > 5 ? `<p class="note">${revs.length - 5} more after these.</p>` : ""}</section>` : ""}
      ${fups.length ? `<section class="box pad fups" aria-labelledby="fu-h"><h3 id="fu-h">Follow-ups due (${fups.length})</h3>
        <p class="note">No reply 5 days after you applied or messaged. Send one short note (<a href="#route/tpl3">copy the template</a>), then set the status to Followed up.</p>
        <div class="jobchips">${fups.map(jobChip).join("")}</div></section>` : ""}
    </div>
    <aside class="stack" aria-label="Progress">
      <div class="stats">
        <div class="stat"><b>${daysFull}</b><span>days fully done</span></div>
        <div class="stat"><b>${streak()}</b><span>day streak</span></div>
        <div class="stat"><b>${applied}</b><span>of ${JOBS.length} applied</span></div>
        <div class="stat"><b>${interviews}·${offers}</b><span>interviews · offers</span></div>
      </div>
      ${queue ? `<div class="box pad stack">
        <h3>Recent weak spots</h3>
        ${weak.length ? `<ul class="plain">${weak.map(v => `<li><b>${esc(v.company)}</b>${v.round ? ` · ${esc(v.round)}` : ""}: ${esc(v.weak)}</li>`).join("")}</ul>` : `<p class="note">After each interview, log what went badly. The last three show here so you fix them before the next one.</p>`}
        <a class="btn" href="#jobs/interviews">${weak.length ? "All interviews" : "Log an interview"}</a>
      </div>` : ""}
      ${queue && focus ? `<div class="box pad stack"><h3>This month's focus</h3><p>${esc(focus)}</p></div>` : ""}
      <div class="box pad stack">
        <h3>This week <small class="note mono">since ${esc(fmt(ws.mon))}</small></h3>
        ${TARGETS.map(([name, goal], j) => `<div><p class="row" style="justify-content:space-between"><span>${name}</span><b class="mono">${ws.n[j]} / ${goal}</b></p>
          <div class="bar" role="img" aria-label="${name}: ${ws.n[j]} of ${goal}"><i style="width:${Math.min(100, 100 * ws.n[j] / goal)}%"></i></div></div>`).join("")}
        ${ws.total >= 30 && ws.replies === 0 ? `<p class="note">${ws.total} applications and no replies yet: the resume is the problem, not the effort. Send it to Claude for a review before applying more.</p>` : ""}
      </div>
      <div class="box pad stack">
        <h3>${plan === SPRINT ? "Sprint" : "Long plan"} progress</h3>
        <div class="bar" role="img" aria-label="${Math.round(100 * planFull / plan.length)}% of days done"><i style="width:${100 * planFull / plan.length}%"></i></div>
        <p class="note mono">${left} days left · ${plan === SPRINT ? "sprint" : "long plan"} ends ${esc(fmt(plan.at(-1).date, {day: "numeric", month: "short", year: "numeric"}))}</p>
      </div>
      <div class="box pad stack">
        <h3>Goals</h3>
        <dl class="kv goals" style="margin:0">
          <dt>Short plan</dt><dd>An AI engineer offer of at least ₹80,000 a month (₹10 LPA fixed), remote or Delhi-NCR, by week 10. Resign only after you sign (<a href="#route/cQ">Stage Q</a>).</dd>
          <dt>Long plan</dt><dd>A ₹2 Cr WFH role in three more offers: $80k remote (<a href="#route/cC">Stage C</a>), $140k senior (<a href="#route/cD">Stage D</a>), then staff at ₹2 Cr (<a href="#route/cE">Stage E</a>): about 3.5 to 4 years, around 2030, sooner if offers come faster.</dd>
        </dl>
      </div>
      <div class="box pad stack"><h3>Tip of the day</h3><p>${esc(TIPS[dayNum(date) % TIPS.length])}</p></div>
      <div class="box pad stack">
        <h3>Rules for today</h3>
        <ul class="plain">
          <li>Interviews come first; move route work to the weekend.</li>
          <li>Re-check each job link on the day you apply. Skip closed ones.</li>
          <li>Stuck for more than an hour: paste the error to Claude.</li>
          <li>Moving devices? Export your code from You &amp; sync.</li>
        </ul>
      </div>
    </aside>
  </div>`;
}

// ---------- Days ----------
function viewDays(arg) {
  const today = todayIso(), long = arg === "long", groups = {};
  // sprint: one row per week; long plan: one row per month, labelled with its phase
  (long ? LONG : SPRINT).forEach(d => (groups[long ? d.date.slice(0, 7) : d.week] ||= []).push(d));
  app.innerHTML = `<div class="stack"><h1>${long ? "Long plan" : "13 weeks"}</h1>
    <nav class="seg" aria-label="Day lists">${[["", "Sprint (13 weeks)"], ["/long", "Long plan (by month)"]].map(([k, n]) => `<a href="#days${k}" aria-current="${k === (long ? "/long" : "")}">${n}</a>`).join("")}</nav>
    <p class="lede">${long ? `From the end of the sprint to the ₹2 Cr offer. Dates assume you join the new job on ${esc(fmt(LONG.find(d => d.phase === "New job, first 90 days").date, {day: "numeric", month: "short", year: "numeric"}))}; if an offer comes earlier or later, ask Claude to shift the plan. ` : ""}Lime: every task done. Striped: some done. Red edge: a past day left open. Tap a day to open it.</p>
    ${Object.entries(groups).map(([w, ds]) => `<div class="week"><h3>${long ? `${esc(parse(w + "-01").toLocaleDateString("en-IN", {month: "short", year: "numeric"}))}<br><span class="note">${esc(ds[0].phase)}</span>` : `Week ${w}<br><span class="note">${esc(fmt(ds[0].date, {day: "numeric", month: "short"}))}</span>`}</h3>
    <div class="dgrid">${ds.map(d => { const s = dayState(d); const cls = d.date === today ? "now" : s.full ? "full" : s.n ? "part" : d.date < today ? "miss" : "";
      return `<a class="dtile ${cls}" href="#day/${d.date}" aria-label="${esc(fmt(d.date, {weekday: "long", day: "numeric", month: "long"}))}: ${s.n} of ${s.of} done"><span class="wd">${esc(fmt(d.date, {weekday: "short"}))}</span><b>${parse(d.date).getDate()}</b><span>${s.n}/${s.of}</span></a>`; }).join("")}</div></div>`).join("")}
  </div>`;
}

// ---------- Jobs ----------
let jf = {q: "", status: "All", mode: "All", due: "All"};
const jobsNav = cur => `<nav class="seg" aria-label="Job lists">${[["", `Plan list (${JOBS.length})`], ["/feed", `Live feed (${FEED.jobs.length})`], ["/interviews", `Interviews (${st.ivs.length})`], ["/offers", `Offers (${st.offers.length})`]].map(([k, n]) => `<a href="#jobs${k}" aria-current="${k === cur}">${n}</a>`).join("")}</nav>`;
function viewJobs(focus) {
  const today = todayIso(), weekEnd = iso(new Date(parse(today).getTime() + 6 * 864e5));
  const counts = Object.fromEntries(STATUSES.map(s => [s, 0])); JOBS.forEach(j => counts[jstatus(j.id)]++);
  const list = JOBS.filter(j => {
    const s = jstatus(j.id), hay = `${j.id} ${j.company} ${j.title} ${j.location} ${j.skills}`.toLowerCase();
    if (jf.q && !hay.includes(jf.q.toLowerCase())) return false;
    if (jf.status !== "All" && s !== jf.status) return false;
    if (jf.mode !== "All" && !j.mode.startsWith(jf.mode)) return false;
    if (jf.due === "Due by this week" && !(j.apply <= weekEnd && s === "Not applied")) return false;
    if (jf.due === "Follow-ups due" && !followDue(j.id)) return false;
    return true;
  });
  app.innerHTML = `<div class="stack"><h1>${JOBS.length} roles</h1>${jobsNav("")}
    <p class="lede">Ordered by when the plan has you ready. Pay in lime is what the employer posted; the rest is Claude's estimate. Emails appear only where a company published one.</p>
    <div class="tally" aria-label="Status counts">${STATUSES.map(s => `<span class="chip${counts[s] && s !== "Not applied" ? " lime" : ""}">${esc(s)} <b class="mono">${counts[s]}</b></span>`).join("")}</div>
    <div class="filters box pad">
      <label class="field">Search<input class="input" id="f-q" type="search" placeholder="Company, title, skill, J012" value="${esc(jf.q)}"></label>
      <label class="field">Status<select class="select" id="f-status">${["All", ...STATUSES].map(s => `<option${s === jf.status ? " selected" : ""}>${s}</option>`).join("")}</select></label>
      <label class="field">Mode<select class="select" id="f-mode">${["All", "Remote", "On-site"].map(s => `<option${s === jf.mode ? " selected" : ""}>${s}</option>`).join("")}</select></label>
      <label class="field">Timing<select class="select" id="f-due">${["All", "Due by this week", "Follow-ups due"].map(s => `<option${s === jf.due ? " selected" : ""}>${s}</option>`).join("")}</select></label>
    </div>
    <p class="note mono" aria-live="polite">${list.length} shown</p>
    ${list.map(j => { const s = jstatus(j.id);
      return `<article class="box pad job card${s !== "Not applied" ? " applied" : ""}" id="${j.id}">
      <div class="stack" style="--gap:10px">
        <p class="row"><span class="chip ink mono">${j.id}</span><span class="chip">${esc(j.mode)}</span>${j.pay ? `<span class="chip lime">${esc(j.pay)}</span>` : `<span class="chip">${esc(j.estimate)} · est.</span>`}</p>
        <h3><span class="co">${esc(j.company)}</span> · ${esc(j.title)}</h3>
        <p class="note">${esc(j.location)}</p>
        <p class="mono note">Apply ${esc(fmt(j.apply))}${j.message ? ` · message ${esc(fmt(j.message))}` : ""} · follow up ${esc(fmt(j.follow))}</p>
      </div>
      <div class="side">
        ${statusSelect(j.id)}
        <a class="btn lime" href="${esc(j.url)}" target="_blank" rel="noopener">Open posting${I.out}</a>
        ${j.email ? `<a class="btn" href="mailto:${esc(j.email)}">${I.mail}${esc(j.email)}</a>` : ""}
      </div>
      <details><summary>Skills, gaps and notes</summary><dl class="kv">
        <dt>Skills asked</dt><dd>${esc(j.skills)}</dd>
        ${j.gaps ? `<dt>Not in the route</dt><dd>${esc(j.gaps)}</dd>` : ""}
        ${j.years ? `<dt>Years asked</dt><dd>${esc(j.years)}</dd>` : ""}
        <dt>Ready from</dt><dd>Week ${esc(j.ready)}</dd>
        <dt>Source</dt><dd>${esc(j.source)}</dd>
        ${j.notes ? `<dt>Notes</dt><dd>${esc(j.notes)}</dd>` : ""}
      </dl></details></article>`; }).join("") || `<p class="empty">No roles match. Clear a filter.</p>`}
  </div>`;
  const bind = (id, k) => document.getElementById(id).addEventListener(id === "f-q" ? "input" : "change", e => { jf[k] = e.target.value; const pos = e.target.selectionStart; viewJobs(); const el = document.getElementById(id); el.focus(); if (id === "f-q") el.setSelectionRange(pos, pos); });
  bind("f-q", "q"); bind("f-status", "status"); bind("f-mode", "mode"); bind("f-due", "due");
  if (focus) spot(focus);
}

// ---------- Interviews: one entry per round, newest first ----------
const RESULTS = ["Waiting", "Passed", "Failed"];
function viewInterviews() {
  const cos = [...new Set(Object.keys(st.jobs).filter(id => jobById[id] && ["Interview", "Offer", "Rejected"].includes(jstatus(id))).map(id => jobById[id].company))];
  app.innerHTML = `<div class="stack"><h1>Interviews</h1>${jobsNav("/interviews")}
    <p class="lede">Log every round on the day, while you still remember it. The questions you couldn't answer are the plan for the next week.</p>
    <form class="box pad stack" id="iv-form">
      <div class="filters">
        <label class="field">Company<input class="input" name="company" list="iv-cos" required autocomplete="off"><datalist id="iv-cos">${cos.map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>
        <label class="field">Round<input class="input" name="round" placeholder="Screen, DSA, system design, HR"></label>
        <label class="field">Date<input class="input" type="date" name="date" value="${todayIso()}" required></label>
        <label class="field">Result<select class="select" name="result">${RESULTS.map(x => `<option>${x}</option>`).join("")}</select></label>
      </div>
      <label class="field">Questions asked<textarea name="qs" placeholder="One per line"></textarea></label>
      <label class="field">What went badly<textarea name="weak" placeholder="What you couldn't answer or answered weakly. This shows on Today."></textarea></label>
      <button class="btn lime" type="submit">Save interview</button>
    </form>
    ${st.ivs.slice().reverse().map(v => `<article class="box pad stack" style="--gap:8px">
      <p class="row"><span class="chip mono">${esc(fmt(v.date, {day: "numeric", month: "short", year: "numeric"}))}</span>${v.round ? `<span class="chip">${esc(v.round)}</span>` : ""}
        <label class="vh" for="ivr-${v.id}">Result</label><select class="select" style="min-height:36px" id="ivr-${v.id}" data-iv="${v.id}">${RESULTS.map(x => `<option${x === v.result ? " selected" : ""}>${x}</option>`).join("")}</select></p>
      <h3>${esc(v.company)}</h3>
      ${v.qs ? `<dl class="kv"><dt>Asked</dt><dd><ul class="plain">${v.qs.split("\n").filter(x => x.trim()).map(x => `<li>${esc(x)}</li>`).join("")}</ul></dd>${v.weak ? `<dt>Went badly</dt><dd>${esc(v.weak)}</dd>` : ""}</dl>` : v.weak ? `<dl class="kv"><dt>Went badly</dt><dd>${esc(v.weak)}</dd></dl>` : ""}
      <p><button type="button" class="btn ghost" style="min-height:36px" data-ivdel="${v.id}">Delete</button></p>
    </article>`).join("") || `<p class="empty">No interviews logged yet.</p>`}
  </div>`;
  document.getElementById("iv-form").addEventListener("submit", e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    st.ivs.push({id: Date.now().toString(36), company: f.company.trim(), round: f.round.trim(), date: f.date, result: f.result, qs: f.qs.trim(), weak: f.weak.trim()});
    save(); toast("Interview saved"); viewInterviews();
  });
}

// ---------- Offers: side by side, best value in each row marked ----------
// shortcut: new-regime slabs as of FY 2025-26, ₹75k standard deduction, PF at the ₹1,800/month statutory floor, no professional tax (Delhi);
// update the slabs if a budget changes them, and read the payslip breakup for the real figure
function inHand(lpa) {
  const gross = lpa * 1e5, taxable = Math.max(0, gross - 75000);
  let tax = [[4e5, 0], [8e5, .05], [12e5, .1], [16e5, .15], [20e5, .2], [24e5, .25], [Infinity, .3]].reduce((t, [top, rate], i, a) => t + Math.max(0, Math.min(taxable, top) - (i ? a[i - 1][0] : 0)) * rate, 0);
  tax = taxable <= 12e5 ? 0 : Math.min(tax, taxable - 12e5); // section 87A rebate up to ₹12 L, with marginal relief just above it
  return Math.round((gross - tax * 1.04 - 21600) / 12);
}
const rupees = n => "₹" + Math.round(n).toLocaleString("en-IN");
function viewOffers() {
  const os = st.offers, inter = Object.keys(st.jobs).filter(id => jstatus(id) === "Interview").length;
  const cos = [...new Set(Object.keys(st.jobs).filter(id => jobById[id] && jstatus(id) === "Offer").map(id => jobById[id].company))];
  const rows = [
    ["Fixed pay", o => o.fixed, o => `₹${o.fixed} LPA`],
    ["Monthly, before tax", o => o.fixed * 1e5 / 12, o => rupees(o.fixed * 1e5 / 12)],
    ["In hand a month (est.)", o => inHand(o.fixed), o => rupees(inHand(o.fixed)) + (inHand(o.fixed) >= 80000 ? " ✓" : "")],
    ["Variable", o => o.variable, o => o.variable ? `₹${o.variable} LPA` : "None"],
    ["Joining bonus", o => o.bonus, o => o.bonus ? rupees(o.bonus) : "None"],
    ["Year 1 total (full variable)", o => o.fixed * 1e5 + o.variable * 1e5 + o.bonus, o => rupees(o.fixed * 1e5 + o.variable * 1e5 + o.bonus)],
    ["Where", null, o => esc(o.mode)],
    ["Notice buyout", null, o => esc(o.buyout)],
    ["Learning (1 to 5)", o => o.learn, o => "★".repeat(o.learn) + "☆".repeat(5 - o.learn)],
    ["Answer by", null, o => o.by ? esc(fmt(o.by)) : "Not set"],
    ["Notes", null, o => esc(o.notes)],
  ];
  app.innerHTML = `<div class="stack"><h1>Offers</h1>${jobsNav("/offers")}
    <p class="lede">Add every offer, even ones you'll turn down: a written offer is leverage for the next one. The goal for the short plan is at least ₹10 LPA fixed, about ₹80,000 a month in hand (✓).</p>
    ${inter && os.length ? `<p class="box pad"><b>You have ${inter} ${inter === 1 ? "company" : "companies"} at Interview.</b> Before you accept, tell them you have an offer and when you must answer. Most will speed up their process or raise their number. Resign only after you sign (<a href="#route/cQ">Stage Q</a>).</p>` : ""}
    ${os.length ? `<div class="box scroll"><table><thead><tr><th scope="col">Offer</th>${os.map(o => `<th scope="col">${esc(o.company)}</th>`).join("")}</tr></thead><tbody>
      ${rows.map(([name, val, show]) => { const best = val && os.length > 1 ? Math.max(...os.map(val)) : null;
        return `<tr><th scope="row" style="background:none;color:inherit">${name}</th>${os.map(o => `<td>${best !== null && val(o) === best && best > 0 ? `<span class="chip lime">${show(o)}</span>` : show(o)}</td>`).join("")}</tr>`; }).join("")}
      <tr><th scope="row" style="background:none;color:inherit"></th>${os.map(o => `<td><button type="button" class="btn ghost" style="min-height:36px" data-ofdel="${o.id}">Delete</button></td>`).join("")}</tr>
    </tbody></table></div>
    <p class="note">Lime marks the best offer in each row. In-hand pay is an estimate: new tax regime, ₹1,800 a month PF, no professional tax. Ask HR for the salary breakup to get the real figure.</p>` : `<p class="empty">No offers yet.</p>`}
    <form class="box pad stack" id="of-form"><h2>Add an offer</h2>
      <div class="filters">
        <label class="field">Company<input class="input" name="company" list="of-cos" required autocomplete="off"><datalist id="of-cos">${cos.map(c => `<option value="${esc(c)}">`).join("")}</datalist></label>
        <label class="field">Fixed pay (LPA)<input class="input" name="fixed" type="number" min="0" step="0.1" required></label>
        <label class="field">Variable (LPA)<input class="input" name="variable" type="number" min="0" step="0.1" value="0"></label>
        <label class="field">Joining bonus (₹)<input class="input" name="bonus" type="number" min="0" step="1000" value="0"></label>
        <label class="field">Where<select class="select" name="mode">${["Remote", "Hybrid, Delhi-NCR", "Office, Delhi-NCR", "Elsewhere"].map(x => `<option>${x}</option>`).join("")}</select></label>
        <label class="field">Notice buyout<select class="select" name="buyout">${["They pay it", "They wait for my notice", "Not discussed"].map(x => `<option>${x}</option>`).join("")}</select></label>
        <label class="field">Learning (1 to 5)<select class="select" name="learn">${[5, 4, 3, 2, 1].map(x => `<option${x === 3 ? " selected" : ""}>${x}</option>`).join("")}</select></label>
        <label class="field">Answer by<input class="input" name="by" type="date"></label>
      </div>
      <label class="field">Notes<textarea name="notes" placeholder="Team, stack, who you'd report to, anything that worried you"></textarea></label>
      <button class="btn lime" type="submit">Add offer</button>
    </form></div>`;
  document.getElementById("of-form").addEventListener("submit", e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    st.offers.push({id: Date.now().toString(36), at: todayIso(), company: f.company.trim(), fixed: +f.fixed, variable: +f.variable || 0, bonus: +f.bonus || 0, mode: f.mode, buyout: f.buyout, learn: +f.learn, by: f.by, notes: f.notes.trim()});
    save(); toast("Offer added"); viewOffers();
  });
}

// ---------- Live feed: data/feed.js, refreshed every 3 h by .github/workflows/job-feed.yml ----------
let ff = {q: "", status: "All", fresh: false};
function viewFeed() {
  const recent = iso(new Date(Date.now() - 2 * 864e5));
  const list = FEED.jobs.filter(j => {
    if (ff.q && !`${j.company} ${j.title} ${j.location}`.toLowerCase().includes(ff.q.toLowerCase())) return false;
    if (ff.status !== "All" && jstatus(j.id) !== ff.status) return false;
    return !ff.fresh || j.seen >= recent;
  });
  app.innerHTML = `<div class="stack"><h1>Live feed</h1>${jobsNav("/feed")}
    <p class="lede">AI roles that are remote from India or in Delhi-NCR, from company career pages, Hacker News Who is hiring, Remote OK and Remotive. ${FEED.updated ? `Last change ${esc(new Date(FEED.updated).toLocaleString("en-IN", {dateStyle: "medium", timeStyle: "short"}))}.` : "Not fetched yet."}</p>
    <p class="note">LinkedIn, Naukri and Wellfound don't allow automated reading: turn on their own job alerts for "AI engineer", remote or Delhi-NCR, posted in the last 24 hours.</p>
    <div class="filters box pad">
      <label class="field">Search<input class="input" id="g-q" type="search" placeholder="Company, title, place" value="${esc(ff.q)}"></label>
      <label class="field">Status<select class="select" id="g-status">${["All", ...STATUSES].map(s => `<option${s === ff.status ? " selected" : ""}>${s}</option>`).join("")}</select></label>
      <label class="field">Found<select class="select" id="g-fresh">${["Any time", "Last 2 days"].map(s => `<option${(s !== "Any time") === ff.fresh ? " selected" : ""}>${s}</option>`).join("")}</select></label>
    </div>
    <p class="note mono" aria-live="polite">${list.length} shown</p>
    ${list.map(j => { const s = jstatus(j.id);
      return `<article class="box pad job card${s !== "Not applied" ? " applied" : ""}">
      <div class="stack" style="--gap:10px">
        <p class="row">${j.seen >= recent ? `<span class="chip lime">New</span>` : ""}<span class="chip">${esc(j.via)}</span></p>
        <h3><span class="co">${esc(j.company)}</span> · ${esc(j.title)}</h3>
        <p class="note">${esc(j.location)}</p>
        <p class="mono note">Posted ${esc(fmt(j.posted))} · found ${esc(fmt(j.seen))}</p>
      </div>
      <div class="side">${statusSelect(j.id)}<a class="btn lime" href="${esc(j.url)}" target="_blank" rel="noopener">Open on ${esc(j.via)}${I.out}</a></div></article>`; }).join("") || `<p class="empty">No roles match. Clear a filter.</p>`}
  </div>`;
  const bind = (id, k, ev) => document.getElementById(id).addEventListener(ev, e => { ff[k] = k === "fresh" ? e.target.value !== "Any time" : e.target.value; const pos = e.target.selectionStart; viewFeed(); const el = document.getElementById(id); el.focus(); if (id === "g-q") el.setSelectionRange(pos, pos); });
  bind("g-q", "q", "input"); bind("g-status", "status", "change"); bind("g-fresh", "fresh", "change");
}

// ---------- Route ----------
const all = l => [...l.steps, ...(l.fund ? FFIN : l.drill ? SFIN : l.id ? CFIN : FIN)];
const stepHtml = (l, s) => esc(s).replace(/\{([rw])(\d+)\}/g, (m, k, n) => { const x = (k === "r" ? l.R : l.W)[+n]; return x ? `<a href="${esc(x[1])}" target="_blank" rel="noopener">${esc(x[0])}</a>${x[2] ? ` <small>(${esc(x[2])})</small>` : ""}` : m; });
const plain = (l, s) => s.replace(/\{([rw])(\d+)\}/g, (m, k, n) => ((k === "r" ? l.R : l.W)[+n] || [m])[0]);
const isDone = k => k[0] === "l" ? st.done.includes(+k.slice(1)) : st.cdone.includes(k);
function card(l, k, tk, badge, sub) {
  return `<article class="box pad card${isDone(k) ? " done" : ""}" id="${k}">
  <div class="chead"><div class="badge">${esc(badge)}</div><div><h2>${esc(l.t)}</h2><p class="sub">${esc(sub)}</p></div>
  <label><input type="checkbox" class="ck" data-done="${k}"${isDone(k) ? " checked" : ""}> ${l.id ? "Done" : "Passed review"}</label></div>
  <p class="goal">${esc(l.goal)}</p><p class="use"><b>You use:</b> ${esc(l.use)}</p>
  <div class="ccols"><div><h3>Steps</h3><ol class="steps">${all(l).map((s, j) => { const key = tk + "-" + j, on = !!st.steps[key];
    return `<li class="${on ? "on" : ""}"><input type="checkbox" class="ck sm" data-step="${key}" aria-label="Step ${j + 1} done"${on ? " checked" : ""}><span>${stepHtml(l, s)}</span></li>`; }).join("")}</ol></div>
  <div class="side2"><h3>Done when</h3><ul>${l.done.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
  ${l.brk ? `<h3 style="margin-top:12px">Break it</h3><ul>${l.brk.map(x => `<li>${esc(x)}</li>`).join("")}</ul>` : ""}
  <button class="btn ink" type="button" data-review="${k}" style="margin-top:14px">${I.copy}Copy review request</button><div data-ta="${k}"></div></div></div>
  ${l.iq ? `<details style="margin-top:16px"><summary>Interview questions you must answer (${l.iq.length})</summary><ol class="iq">${l.iq.map(q => `<li>${esc(q)}</li>`).join("")}</ol></details>` : ""}
  </article>`;
}
// copy-paste messages for the job search; [brackets] are the only parts to change
const TPL = [
  ["1. Connection request", "LinkedIn: a company's page → People → filter by your college or TCS → pick 3 engineers → Connect → Add a note.",
    "Hi [first name], I'm an engineer at TCS (also from [college]). I'm applying to [company]'s [job title] role and would value 2 minutes of your view on the team. Thanks!",
    "Drop the college part if you didn't share one. Set the job to Messaged in Jobs."],
  ["2. Ask for a referral", "When they accept the request, usually within 1 to 4 days. Attach your resume as a PDF.",
    "Thanks for connecting, [first name]. I'm applying for this role: [job link]. I've built [one line: your best project, e.g. a RAG search tool over 10k documents with evaluation]: [GitHub link]. Would you be open to referring me? I've attached my resume. No worries at all if not.",
    "No reply in 5 days: it shows under Follow-ups due on Today."],
  ["3. Referral follow-up (send once, then stop)", "5 days after message 2 with no reply.",
    "Hi [first name], just bumping this in case it got buried. Totally fine if it's not possible.",
    "Set the job to Followed up. Never send a second follow-up: move on to the next person."],
  ["4. Recruiter follow-up after applying", "When a job shows under Follow-ups due. Search LinkedIn for \"[company] recruiter\" or \"[company] talent acquisition\".",
    "Hi [name], I applied for [job title] on [date]. I've built [one line: your best project]: [link]. Happy to share more if helpful. Thanks for your time!",
    "Set the job to Followed up and it drops off the list."],
  ["5. Thank-you after an interview", "Same day, to the recruiter or the interviewer if you have their email or LinkedIn.",
    "Hi [name], thank you for today's [round] interview. I enjoyed the question on [one thing you discussed]. Looking forward to the next steps.",
    "Then log the round in Jobs → Interviews while you remember it."],
  ["6. You have an offer: tell the others", "When you get an offer and other companies are still at Interview. Send to each of their recruiters.",
    "Hi [name], quick update: I've received an offer from another company and need to reply by [date]. [Company] is my first choice, so I wanted to check whether we can complete the remaining rounds before then.",
    "This is normal and polite. Most companies speed up. Never name the other company or its number unless asked."],
  ["7. Ask HR for the salary breakup", "After a verbal or written offer, before you accept.",
    "Hi [name], thank you for the offer. Could you share the full salary breakup (basic, HRA, PF, variable and any joining bonus) so I can review it properly? I'll get back to you by [date].",
    "Enter the numbers in Jobs → Offers to compare."],
];
const GROUPS = {
  career: ["Career", () => C.map(l => card(l, "c" + l.id, "c" + l.id, l.id, `${l.plan} · ${l.when}`))],
  skills: ["Skill drills", () => S.map(l => card(l, "s" + l.id, "s" + l.id, l.id, `Skill drill · ${l.when}`))],
  fund: ["Fundamentals", () => F.map(l => card(l, "s" + l.id, "s" + l.id, l.id, `Fundamentals · ${l.when}`))],
  build: ["Build levels", () => L.map((l, i) => card(l, "l" + i, String(i), i, `Level ${i} · ${P[l.p][0]} · about ${l.wk}`))],
  msgs: ["Messages", () => [`<p class="lede">Copy, change the parts in [brackets], send. You don't need to write anything yourself. Aim for 3 referral asks a week.</p>`,
    ...TPL.map(([name, when, text, then], i) => `<article class="box pad stack" id="tpl${i}"><h3>${esc(name)}</h3><p class="note"><b>When:</b> ${esc(when)}</p>
      <blockquote style="margin:0;padding:12px 14px;border-left:4px solid var(--ink);background:var(--paper)">${esc(text)}</blockquote>
      <p class="note"><b>Then:</b> ${esc(then)}</p><p><button class="btn ink" type="button" data-tpl="${i}">${I.copy}Copy message</button></p><div data-tta="${i}"></div></article>`)]],
};
const groupOf = k => k.startsWith("tpl") ? "msgs" : k[0] === "c" ? "career" : k.startsWith("sS") ? "skills" : k.startsWith("sF") ? "fund" : "build";
let rg = "build";
function viewRoute(focus) {
  if (focus) rg = groupOf(focus);
  const lvDone = st.done.length, stepsDone = Object.values(st.steps).filter(Boolean).length;
  app.innerHTML = `<div class="stack"><h1>The route</h1>
    <p class="lede mono">${lvDone} of ${L.length} levels passed · ${stepsDone} steps ticked</p>
    <nav class="seg" aria-label="Route sections">${Object.entries(GROUPS).map(([k, [n]]) => `<a href="#route/${k}" aria-current="${k === rg}">${n}</a>`).join("")}</nav>
    ${GROUPS[rg][1]().join("")}</div>`;
  if (focus) spot(focus);
}
const spot = id => { const el = document.getElementById(id); if (!el) return; requestAnimationFrame(() => { el.scrollIntoView({block: "start"}); el.classList.add("flash"); setTimeout(() => el.classList.remove("flash"), 1300); }); };
function reviewText(k) {
  const isC = k[0] === "c", isS = k[0] === "s", l = isC ? C.find(x => "c" + x.id === k) : isS ? [...S, ...F].find(x => "s" + x.id === k) : L[+k.slice(1)];
  const name = isC ? `career stage ${l.id} (${l.t})` : isS ? `${l.fund ? "fundamentals drill" : "skill drill"} ${l.id} (${l.t})` : `Level ${k.slice(1)} (${l.t})`;
  return `Review my ${name} work from my AI engineer route to a ₹2 Cr remote role.
Repo: <path or GitHub URL>
Goal: ${l.goal}
Stack I was told to use: ${l.use}
Steps I followed:
${l.steps.map((s, j) => `${j + 1}. ` + plain(l, s)).join("\n")}
Done-when checks (my evidence is in the repo):
${l.done.map(d => "- " + d).join("\n")}
${l.brk ? `Break-it attacks I ran:\n${l.brk.map(d => "- " + d).join("\n")}\n` : ""}Review against: works, correctness, security, cost, tests, observability, simplicity, and my notes.
Tell me: what I did well, fixes ranked by severity, what I missed, and whether I'm ready to move on.${l.iq ? `\nAfter the review, quiz me on 3 of these interview questions one at a time, grade each answer, and tell me what a strong answer adds:\n${l.iq.map(q => "- " + q).join("\n")}` : ""}`;
}

// ---------- You & sync ----------
const encode = () => "RT1:" + btoa(unescape(encodeURIComponent(JSON.stringify(st))));
// ---------- You: monthly review, pay ladder, proof list ----------
const prevMonth = m => { const [y, mo] = m.split("-").map(Number); return mo === 1 ? `${y - 1}-12` : `${y}-${pad(mo - 1)}`; };
const monthName = m => parse(m + "-01").toLocaleDateString("en-IN", {month: "long", year: "numeric"});
const safeUrl = u => /^https?:\/\//i.test(u || "") ? u : "";
function monthStats(m) {
  const inM = s => s && s.startsWith(m), logs = Object.values(st.jobs).map(j => j.log || {});
  return [["Plan tasks ticked", Object.values(st.doneOn).filter(inM).length],
    ["Applications and messages", logs.filter(l => inM(l.Applied) || inM(l.Messaged)).length],
    ["Replies", logs.filter(l => inM(l.Interview) || inM(l.Offer) || inM(l.Rejected)).length],
    ["Interview rounds logged", st.ivs.filter(v => inM(v.date)).length],
    ["Proof items added", st.proof.filter(x => inM(x.date)).length],
    ["Offers added", st.offers.filter(o => inM(o.at)).length]];
}
const QS = [["moved", "What moved forward?"], ["stalled", "What stalled, and why?"], ["cut", "What will you cut or do less of?"], ["focus", "One focus for next month"]];
const monthReviewText = m => { const r = st.reviews[m] || {}; return `My monthly review for ${monthName(m)} (Route to 2 Cr tracker).\n\nNumbers:\n${monthStats(m).map(([k, n]) => `- ${k}: ${n}`).join("\n")}\n\n${QS.map(([k, q]) => `${q}\n${r[k] || "(blank)"}`).join("\n\n")}\n\nAdjust my plan for next month: what should change, what should I drop, and is my focus the right one?`; };

// pay ladder targets: dates come from the long plan's phase starts, so they move if the plan is rebuilt
// shortcut: USD offers converted at ₹88/$, update FX if the rupee moves a lot
const FX = 88, phaseStart = ph => (LONG.find(d => d.phase === ph) || {}).date;
const LADDER = [["Q", "Stage Q: AI engineer", 10, "New job, first 90 days"], ["C", "Stage C: $80k remote", 80000 * FX / 1e5, "Stage D: build senior scope"], ["D", "Stage D: $140k senior", 140000 * FX / 1e5, "Stage E: lead and publish"], ["E", "Stage E: ₹2 Cr staff", 200, null]]
  .map(([k, name, lpa, ph]) => ({k, name, lpa: Math.round(lpa), date: ph ? phaseStart(ph) : (LONG.at(-1) || DAYS.at(-1)).date}));
const lakh = n => n >= 100 ? `₹${+(n / 100).toFixed(2)} Cr` : `₹${n} L`;
function payChart() {
  const pay = st.pay.slice().sort((a, b) => a.date < b.date ? -1 : 1), today = todayIso();
  if (!pay.length) return `<p class="empty">Add your current pay to start the ladder.</p>`;
  const W = 720, H = 300, L = 56, R = 70, T = 16, B = 34, t0 = parse(pay[0].date < today ? pay[0].date : today), t1 = parse(LADDER.at(-1).date);
  const x = s => L + (parse(s) - t0) / (t1 - t0) * (W - L - R), lo = Math.log(Math.min(3, pay[0].lpa)), hi = Math.log(250);
  const y = v => T + (hi - Math.log(Math.max(v, .1))) / (hi - lo) * (H - T - B); // log scale: ₹3 L to ₹2.5 Cr on one axis
  const step = pts => pts.map((p, i) => `${i ? `H${x(p.date).toFixed(1)}V` : `M${x(p.date).toFixed(1)},`}${y(p.lpa).toFixed(1)}`).join("");
  const tgt = [{date: pay[0].date, lpa: pay[0].lpa}, ...LADDER], act = [...pay, {date: today, lpa: pay.at(-1).lpa}];
  const years = []; for (let yr = t0.getFullYear() + 1; yr <= t1.getFullYear(); yr++) years.push(`${yr}-01-01`);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="pc-t" style="width:100%;height:auto;display:block;font:12px var(--mono)"><title id="pc-t">Pay ladder: your pay against the plan's targets. The table below has the same numbers.</title>
    ${[5, 10, 25, 50, 100, 200].filter(v => y(v) > T && y(v) < H - B + 1).map(v => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#d9d3c6"/><text x="${L - 6}" y="${y(v) + 4}" text-anchor="end" fill="#4a463f">${lakh(v)}</text>`).join("")}
    ${years.map(d => `<text x="${x(d)}" y="${H - 10}" text-anchor="middle" fill="#4a463f">${d.slice(0, 4)}</text>`).join("")}
    <line x1="${x(today)}" x2="${x(today)}" y1="${T}" y2="${H - B}" stroke="#121212" stroke-dasharray="2 3"/><text x="${x(today) + 4}" y="${T + 10}" fill="#121212">today</text>
    <path d="${step(tgt)}" fill="none" stroke="#121212" stroke-width="2" stroke-dasharray="6 4"/>
    ${LADDER.map(p => `<g><circle cx="${x(p.date)}" cy="${y(p.lpa)}" r="5" fill="#fffdf8" stroke="#121212" stroke-width="2"/><text x="${x(p.date) + 8}" y="${y(p.lpa) - 8}" fill="#121212">${p.k} ${lakh(p.lpa)}</text><title>${esc(p.name)}: ${lakh(p.lpa)} by ${esc(fmt(p.date, {month: "short", year: "numeric"}))}</title></g>`).join("")}
    <path d="${step(act)}" fill="none" stroke="#ff4b2b" stroke-width="2.5"/>
    ${pay.map(p => `<g><circle cx="${x(p.date)}" cy="${y(p.lpa)}" r="5" fill="#ff4b2b" stroke="#fffdf8" stroke-width="2"/><title>You: ${lakh(p.lpa)} from ${esc(fmt(p.date, {day: "numeric", month: "short", year: "numeric"}))}</title></g>`).join("")}
    <text x="${x(today) + 8}" y="${y(pay.at(-1).lpa) + 16}" fill="#c4361c" font-weight="700">You ${lakh(pay.at(-1).lpa)}</text>
  </svg>
  <p class="row note"><span><svg width="28" height="8" aria-hidden="true"><line x1="0" x2="28" y1="4" y2="4" stroke="#121212" stroke-width="2" stroke-dasharray="6 4"/></svg> Plan target</span><span><svg width="28" height="8" aria-hidden="true"><line x1="0" x2="28" y1="4" y2="4" stroke="#ff4b2b" stroke-width="2.5"/></svg> Your pay</span></p>`;
}
function payStatus() {
  const pay = st.pay.slice().sort((a, b) => a.date < b.date ? -1 : 1), now = pay.at(-1), today = todayIso();
  if (!now) return "";
  const due = LADDER.filter(p => p.date <= today).at(-1), next = LADDER.find(p => p.lpa > now.lpa);
  const behind = due && now.lpa < due.lpa;
  return `<p class="box pad">${behind ? `<b>Behind:</b> the plan has you at ${lakh(due.lpa)} (${esc(due.name)}) by now. Ask Claude to re-plan from where you are.` : next ? `<b>On track.</b> Next rung: ${lakh(next.lpa)} (${esc(next.name)}) by ${esc(fmt(next.date, {month: "short", year: "numeric"}))}, about ${Math.max(0, Math.round((parse(next.date) - parse(today)) / (30.4 * 864e5)))} months away.` : `<b>Top rung reached.</b>`}</p>`;
}

// ---------- Growth: monthly review, pay ladder, proof list; #growth[/review|/pay|/proof] ----------
function viewGrowth(tab) {
  tab = ["review", "pay", "proof"].includes(tab) ? tab : "review";
  const m0 = prevMonth(todayIso().slice(0, 7)), rv = st.reviews[m0] || {}, proof = st.proof.slice().sort((a, b) => a.date < b.date ? 1 : -1);
  const nav = `<nav class="seg" aria-label="Growth">${[["review", "Monthly review"], ["pay", "Pay ladder"], ["proof", `Proof (${st.proof.length})`]].map(([k, n]) => `<a href="#growth/${k}" aria-current="${k === tab}">${n}</a>`).join("")}</nav>`;
  app.innerHTML = `<div class="stack"><h1>Growth</h1>${nav}
${tab === "review" ? `    <section class="box pad stack" id="review" aria-labelledby="rv-h2">
      <h2 id="rv-h2">Monthly review</h2>
      <p class="lede">On the first days of each month, look back at the last one. Save it, then copy it to Claude to adjust the plan.</p>
      <form class="stack" id="rv-form">
        <label class="field" style="max-width:240px">Month<input class="input" type="month" name="m" value="${m0}" required></label>
        <div class="tally">${monthStats(m0).map(([k, n]) => `<span class="chip">${k} <b class="mono">${n}</b></span>`).join("")}</div>
        ${QS.map(([k, q]) => `<label class="field">${q}<textarea name="${k}" style="min-height:72px">${esc(rv[k])}</textarea></label>`).join("")}
        <p class="row"><button class="btn lime" type="submit">Save review</button><button class="btn" type="button" id="rv-copy">${I.copy}Copy for Claude</button></p>
      </form>
      ${Object.keys(st.reviews).length ? `<details><summary>Past reviews (${Object.keys(st.reviews).length})</summary>${Object.keys(st.reviews).sort().reverse().map(m => `<dl class="kv"><dt>${esc(monthName(m))}</dt><dd>Focus: ${esc(st.reviews[m].focus || "not set")}</dd></dl>`).join("")}</details>` : ""}
    </section>` : tab === "pay" ? `    <section class="box pad stack" id="pay" aria-labelledby="pay-h">
      <h2 id="pay-h">Pay ladder</h2>
      <p class="lede">Your fixed pay against the plan: ₹10 L, then $80k (about ${lakh(LADDER[1].lpa)}), $140k (about ${lakh(LADDER[2].lpa)}), then ₹2 Cr. Add a point each time your pay changes.</p>
      ${payStatus()}${payChart()}
      <details><summary>Table view</summary><div class="scroll"><table><thead><tr><th scope="col">When</th><th scope="col">What</th><th scope="col">Fixed pay</th><th scope="col"></th></tr></thead><tbody>
        ${[...st.pay.map(p => ({...p, you: true})), ...LADDER].sort((a, b) => a.date < b.date ? -1 : 1).map(p => `<tr><td>${esc(fmt(p.date, {month: "short", year: "numeric"}))}</td><td>${p.you ? "Your pay" : `Target: ${esc(p.name)}`}</td><td class="mono">${lakh(p.lpa)}</td><td>${p.you ? `<button type="button" class="btn ghost" style="min-height:36px" data-paydel="${p.id}">Delete</button>` : ""}</td></tr>`).join("")}
      </tbody></table></div></details>
      <form class="row" id="pay-form" style="align-items:end">
        <label class="field">From<input class="input" type="date" name="date" value="${todayIso()}" required></label>
        <label class="field">Fixed pay (LPA)<input class="input" type="number" name="lpa" min="0.1" step="0.1" required></label>
        <button class="btn ink" type="submit">Add pay point</button>
      </form>
    </section>` : `    <section class="box pad stack" id="proof" aria-labelledby="pr-h">
      <h2 id="pr-h">Proof list</h2>
      <p class="lede">Everything a hiring manager can open and check: shipped projects, posts, merged PRs, talks. Senior remote roles pay for this, and it becomes your resume.</p>
      ${proof.length ? `<ul class="plain">${proof.map(x => `<li><span class="chip">${esc(x.type)}</span> ${safeUrl(x.url) ? `<a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(x.title)}</a>` : esc(x.title)} <small class="note mono">${esc(fmt(x.date, {month: "short", year: "numeric"}))}</small>${x.shows ? `<br><span class="note">${esc(x.shows)}</span>` : ""} <button type="button" class="btn ghost" style="min-height:32px;padding:0 8px" data-proofdel="${x.id}">Delete</button></li>`).join("")}</ul>
        <p><button class="btn" type="button" id="pr-copy">${I.copy}Copy as resume bullets</button></p>` : `<p class="empty">Nothing yet. The first thing you ship goes here.</p>`}
      <form class="stack" id="pr-form">
        <div class="filters">
          <label class="field">Title<input class="input" name="title" required placeholder="lumen: RAG eval harness"></label>
          <label class="field">Type<select class="select" name="type">${["Project", "Blog post", "Open-source PR", "Talk", "Certificate", "Other"].map(x => `<option>${x}</option>`).join("")}</select></label>
          <label class="field">Link<input class="input" type="url" name="url" placeholder="https://" required></label>
          <label class="field">Date<input class="input" type="date" name="date" value="${todayIso()}" required></label>
        </div>
        <label class="field">What it shows<input class="input" name="shows" placeholder="Cut retrieval latency 40% on 10k docs; 120 GitHub stars"></label>
        <p><button class="btn ink" type="submit">Add proof</button></p>
      </form>
    </section>`}
    <div id="g-out"></div></div>`;
  const form = (id, fn) => document.getElementById(id).addEventListener("submit", e => { e.preventDefault(); fn(Object.fromEntries(new FormData(e.target))); save(); viewGrowth(tab); });
  const copy = async (txt, ok) => { try { await navigator.clipboard.writeText(txt); toast(ok); } catch (e) { const box = document.getElementById("g-out"); box.innerHTML = `<label class="field">Copy this text<textarea readonly></textarea></label>`; const ta = box.querySelector("textarea"); ta.value = txt; ta.select(); } };
  if (tab === "review") {
    form("rv-form", f => { st.reviews[f.m] = {moved: f.moved.trim(), stalled: f.stalled.trim(), cut: f.cut.trim(), focus: f.focus.trim()}; toast("Review saved"); });
    document.getElementById("rv-copy").onclick = () => { const m = document.querySelector("#rv-form [name=m]").value, d = document.getElementById("rv-form"); st.reviews[m] = Object.fromEntries(QS.map(([k]) => [k, d[k].value.trim()])); save(); copy(monthReviewText(m), "Review copied. Paste it to Claude."); };
    document.querySelector("#rv-form [name=m]").addEventListener("change", e => { const v = st.reviews[e.target.value] || {}, d = document.getElementById("rv-form"); QS.forEach(([k]) => d[k].value = v[k] || ""); d.querySelector(".tally").innerHTML = monthStats(e.target.value).map(([k, n]) => `<span class="chip">${k} <b class="mono">${n}</b></span>`).join(""); });
  } else if (tab === "pay") {
    form("pay-form", f => { st.pay.push({id: Date.now().toString(36), date: f.date, lpa: +f.lpa}); toast("Pay point added"); });
  } else {
    form("pr-form", f => { if (!safeUrl(f.url)) return toast("Links must start with http:// or https://"); st.proof.push({id: Date.now().toString(36), type: f.type, title: f.title.trim(), url: f.url.trim(), date: f.date, shows: f.shows.trim()}); toast("Proof added"); });
    const pc = document.getElementById("pr-copy"); if (pc) pc.onclick = () => copy(proof.map(x => `- ${x.title}${x.shows ? `: ${x.shows}` : ""} (${x.url})`).join("\n"), "Bullets copied");
  }
}

function viewYou() {
  app.innerHTML = `<div class="stack"><h1>You &amp; sync</h1>
    <section class="box pad stack" aria-labelledby="sync-h">
      <h2 id="sync-h">Move progress between devices</h2>
      <p class="lede">Your ticks live in this browser only. On the device you used last, copy your code. On the other device, paste it and load. Loading replaces that device's progress.</p>
      <div class="two">
        <div class="stack" style="--gap:10px"><h3>1. Copy from here</h3><button class="btn lime" type="button" id="x-copy">${I.copy}Copy my progress code</button>
          <button class="btn" type="button" id="x-file">Download a backup file</button>${st.backupAt ? `<p class="note">Last backup: ${esc(fmt(st.backupAt))}</p>` : ""}</div>
        <div class="stack" style="--gap:10px"><h3>2. Load on the other device</h3>
          <label class="field">Progress code<textarea id="x-in" placeholder="Paste a code that starts with RT1:"></textarea></label>
          <button class="btn ink" type="button" id="x-load">Load this code</button>
          <label class="field">Or load a backup file<input class="input" type="file" id="x-upload" accept=".json,application/json"></label><p id="x-msg" role="alert"></p></div>
      </div>
      <details><summary>Start over</summary><p class="note" style="margin:8px 0">Clears every tick and job status on this device. Copy your code first if you might want it back.</p>
        <button class="btn" type="button" id="x-reset">Clear this device's progress</button></details>
    </section>
    <div class="profile stack">${document.getElementById("profile").innerHTML}</div></div>`;
  document.getElementById("x-copy").onclick = async () => { const c = encode(); try { await navigator.clipboard.writeText(c); toast("Code copied"); } catch (e) { const ta = document.getElementById("x-in"); ta.value = c; ta.select(); toast("Copy the selected code"); } };
  document.getElementById("x-file").onclick = () => { downloadBackup(); viewYou(); };
  document.getElementById("x-upload").onchange = async e => { const f = e.target.files[0]; if (!f) return; document.getElementById("x-in").value = await f.text(); document.getElementById("x-load").click(); };
  document.getElementById("x-load").onclick = () => {
    const raw = document.getElementById("x-in").value.trim(), msg = document.getElementById("x-msg");
    try {
      const obj = raw.startsWith("RT1:") ? JSON.parse(decodeURIComponent(escape(atob(raw.slice(4))))) : JSON.parse(raw);
      if (typeof obj !== "object" || !obj.day || !obj.jobs) throw new Error("shape");
      st = Object.assign(blank(), obj); save(); msg.className = ""; msg.textContent = "Loaded. Your progress from the other device is here now."; toast("Progress loaded");
    } catch (e) { msg.className = "err"; msg.textContent = "That didn't load. Copy the code again from the other device (it starts with RT1:), or pick a file named route-tracker-backup-….json."; }
  };
  const r = document.getElementById("x-reset"); let armed = false;
  r.onclick = () => { if (!armed) { armed = true; r.textContent = "Click again to clear everything"; r.classList.add("ink"); return; } st = blank(); save(); toast("Progress cleared"); viewYou(); };
}

// ---------- events ----------
app.addEventListener("change", e => {
  const el = e.target, ds = el.dataset;
  if (ds.day) { (st.day[ds.day] ||= {})[ds.k] = el.checked; const dk = ds.day + ":" + ds.k; if (el.checked) st.doneOn[dk] = todayIso(); else delete st.doneOn[dk]; if (ds.k === "m") queueRevision(ds.day, el.checked); save(); const was = window.scrollY, queue = !location.hash.startsWith("#day/"); viewToday(queue ? undefined : ds.day); window.scrollTo(0, was); document.getElementById("ck-" + ds.k)?.focus(); if (el.checked) toast(queue ? "Done. Next one is up." : dayState(DAYS[dayIdx(ds.day)]).full ? "Day done. See you tomorrow." : "Saved"); return; }
  if (ds.x) { (st.day[ds.x] ||= {})[ds.k] = el.checked; save(); const was = window.scrollY, id = el.id; viewToday(location.hash.startsWith("#day/") ? ds.x : undefined); window.scrollTo(0, was); document.getElementById(id)?.focus(); if (el.checked) toast("Small win. Keep going."); return; }
  if (ds.job) { const jr = st.jobs[ds.job] ||= {}; jr.status = el.value; (jr.log ||= {})[el.value] ||= todayIso(); save(); toast(`${jobById[ds.job] ? jobById[ds.job].company : ds.job}: ${el.value}`);
    if (location.hash === "" || location.hash === "#today") { const was = window.scrollY; viewToday(); window.scrollTo(0, was); return; } el.closest(".job")?.classList.toggle("applied", el.value !== "Not applied"); return; }
  if (ds.iv) { const v = st.ivs.find(x => x.id === ds.iv); if (v) { v.result = el.value; save(); toast(`${v.company}: ${el.value}`); } return; }
  if (ds.step) { st.steps[ds.step] = el.checked; save(); el.closest("li").classList.toggle("on", el.checked); return; }
  if (ds.done) { const k = ds.done;
    if (k[0] === "l") { const i = +k.slice(1); st.done = el.checked ? [...new Set([...st.done, i])] : st.done.filter(x => x !== i); }
    else st.cdone = el.checked ? [...new Set([...st.cdone, k])] : st.cdone.filter(x => x !== k);
    save(); el.closest(".card").classList.toggle("done", el.checked); }
});
app.addEventListener("click", async e => {
  const rv = e.target.closest("[data-rev]");
  if (rv) { const r = st.rev[rv.dataset.rev], ok = !!rv.dataset.ok; r.s = ok ? r.s + 1 : 0; if (r.s < GAPS.length) r.due = addDays(todayIso(), GAPS[r.s]); save();
    const was = window.scrollY; viewToday(); window.scrollTo(0, was); toast(!ok ? "Back in 3 days" : r.s < GAPS.length ? `Next in ${GAPS[r.s]} days` : "Learned. It won't come back."); return; }
  const dl = e.target.closest("[data-ivdel]");
  if (dl) { if (!dl.dataset.armed) { dl.dataset.armed = 1; dl.textContent = "Click again to delete"; return; } st.ivs = st.ivs.filter(v => v.id !== dl.dataset.ivdel); save(); toast("Interview deleted"); viewInterviews(); return; }
  if (e.target.closest("[data-backup]")) { downloadBackup(); const was = window.scrollY; viewToday(); window.scrollTo(0, was); return; }
  const od = e.target.closest("[data-ofdel]");
  if (od) { if (!od.dataset.armed) { od.dataset.armed = 1; od.textContent = "Click again to delete"; return; } st.offers = st.offers.filter(o => o.id !== od.dataset.ofdel); save(); toast("Offer deleted"); viewOffers(); return; }
  const pd = e.target.closest("[data-paydel],[data-proofdel]");
  if (pd) { const isPay = "paydel" in pd.dataset; if (!pd.dataset.armed) { pd.dataset.armed = 1; pd.textContent = "Click again"; return; }
    if (isPay) st.pay = st.pay.filter(p => p.id !== pd.dataset.paydel); else st.proof = st.proof.filter(p => p.id !== pd.dataset.proofdel); save(); toast("Deleted"); viewGrowth(isPay ? "pay" : "proof"); return; }
  const sk = e.target.closest("[data-skip]");
  if (sk) { const c = (st.day[sk.dataset.skip] ||= {}), k = sk.dataset.k, was = window.scrollY; c[k] = c[k] === "skip" ? false : "skip"; save();
    location.hash.startsWith("#day/") ? viewToday(sk.dataset.skip) : viewToday(); window.scrollTo(0, was); toast(c[k] ? "Skipped" : "Back in the queue"); return; }
  const tp = e.target.closest("[data-tpl]");
  if (tp) { const i = tp.dataset.tpl, txt = TPL[i][2];
    try { await navigator.clipboard.writeText(txt); toast("Copied. Change the [brackets] before sending."); }
    catch (err) { const box = app.querySelector(`[data-tta="${i}"]`); box.innerHTML = `<label class="field">Copy this text<textarea readonly></textarea></label>`; const ta = box.querySelector("textarea"); ta.value = txt; ta.select(); }
    return; }
  const b = e.target.closest("[data-review]"); if (!b) return;
  const k = b.dataset.review, txt = reviewText(k);
  try { await navigator.clipboard.writeText(txt); toast("Review request copied. Paste it to Claude."); }
  catch (err) { const box = app.querySelector(`[data-ta="${k}"]`); box.innerHTML = `<label class="field" style="margin-top:10px">Copy this text<textarea readonly></textarea></label>`; const ta = box.querySelector("textarea"); ta.value = txt; ta.select(); }
});

// ---------- router: #today, #day/YYYY-MM-DD, #days, #jobs[/J001], #route[/group|/cardId], #growth[/review|/pay|/proof], #you ----------
function route() {
  const h = location.hash.slice(1) || "today", [v, arg] = h.split("/");
  const tab = v === "day" ? "today" : v;
  document.querySelectorAll(".nav a,.tabbar a").forEach(a => a.getAttribute("href") === "#" + tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (v === "day") viewToday(arg);
  else if (v === "days") viewDays(arg);
  else if (v === "jobs") arg === "feed" ? viewFeed() : arg === "interviews" ? viewInterviews() : arg === "offers" ? viewOffers() : viewJobs(arg);
  else if (v === "route") { if (arg && GROUPS[arg]) { rg = arg; viewRoute(); } else viewRoute(arg); }
  else if (v === "growth") viewGrowth(arg);
  else if (v === "you") viewYou();
  else viewToday();
  if (!arg) window.scrollTo(0, 0);
  document.title = `${tab[0].toUpperCase() + tab.slice(1)} · Route to 2 Cr`;
}
addEventListener("hashchange", route);
route();
}
