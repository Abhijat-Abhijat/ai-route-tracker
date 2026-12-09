{
const {P, FIN, L, CFIN, C, SFIN, S, FFIN, F} = window.PLAN;
const JOBS = window.JOBS, SPRINT = window.DAYS, LONG = window.LONG_DAYS || [], DAYS = [...SPRINT, ...LONG], FEED = window.FEED || {updated: "", jobs: []};
const STATUSES = ["Not applied", "Applied", "Messaged", "Followed up", "Interview", "Offer", "Rejected", "Closed"];
const KEY = "routeTracker.v1";
const app = document.getElementById("app");

// state: one object in localStorage; every write goes through save()
const blank = () => ({day: {}, steps: {}, done: [], cdone: [], jobs: {}});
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
const jobById = Object.fromEntries(JOBS.map(j => [j.id, j]));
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
const dayState = d => { const ts = tasksOf(d), ck = st.day[d.date] || {}; const n = ts.filter(x => ck[x[0]]).length; return {n, of: ts.length, full: ts.length && n === ts.length}; };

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
function viewToday(date) {
  const today = clampDay(todayIso()); date = clampDay(date || today);
  const i = dayIdx(date), d = DAYS[i], ds = dayState(d), ck = st.day[date] || {};
  const before = todayIso() < DAYS[0].date, after = todayIso() > DAYS.at(-1).date;
  const daysFull = DAYS.filter(x => x.date <= today && dayState(x).full).length;
  const applied = JOBS.filter(j => !["Not applied", "Closed"].includes(jstatus(j.id))).length;
  const interviews = JOBS.filter(j => ["Interview", "Offer"].includes(jstatus(j.id))).length;
  const offers = JOBS.filter(j => jstatus(j.id) === "Offer").length;
  const plan = i < SPRINT.length ? SPRINT : LONG, planFull = plan.filter(x => x.date <= today && dayState(x).full).length;
  const left = Math.max(0, Math.round((parse(plan.at(-1).date) - parse(todayIso())) / 864e5));
  const ids = [...new Set((d.outreach.match(/J\d{3}/g) || []))];
  const tasks = tasksOf(d).map(([k, name, dur, text]) => `
    <section class="box pad task${ck[k] ? " done" : ""}" aria-labelledby="t-${k}">
      <input type="checkbox" class="ck" id="ck-${k}" data-day="${date}" data-k="${k}"${ck[k] ? " checked" : ""} aria-describedby="t-${k}">
      <div>
        <h3 id="t-${k}"><label for="ck-${k}">${name}</label>${dur ? `<small>${dur}</small>` : ""}</h3>
        <p>${linkify(text)}</p>
        ${k === "o" && ids.length ? `<div class="jobchips">${ids.map(id => `<div class="jobchip"><a class="mono" href="#jobs/${id}">${id}</a><span>${esc(jobById[id].company.replace(/ \(client.*\)/, ""))}</span><a class="btn ghost" style="min-height:36px;padding:0 8px" href="${esc(jobById[id].url)}" target="_blank" rel="noopener" aria-label="Open ${id} posting">${I.out}</a>${statusSelect(id)}</div>`).join("")}</div>` : ""}
      </div>
    </section>`).join("");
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
      ${tasks || `<p class="empty">Nothing planned for this day.</p>`}
    </div>
    <aside class="stack" aria-label="Progress">
      <div class="stats">
        <div class="stat"><b>${daysFull}</b><span>days fully done</span></div>
        <div class="stat"><b>${streak()}</b><span>day streak</span></div>
        <div class="stat"><b>${applied}</b><span>of ${JOBS.length} applied</span></div>
        <div class="stat"><b>${interviews}·${offers}</b><span>interviews · offers</span></div>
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
const jobsNav = cur => `<nav class="seg" aria-label="Job lists">${[["", `Plan list (${JOBS.length})`], ["/feed", `Live feed (${FEED.jobs.length})`]].map(([k, n]) => `<a href="#jobs${k}" aria-current="${k === cur}">${n}</a>`).join("")}</nav>`;
function viewJobs(focus) {
  const today = todayIso(), weekEnd = iso(new Date(parse(today).getTime() + 6 * 864e5));
  const counts = Object.fromEntries(STATUSES.map(s => [s, 0])); JOBS.forEach(j => counts[jstatus(j.id)]++);
  const list = JOBS.filter(j => {
    const s = jstatus(j.id), hay = `${j.id} ${j.company} ${j.title} ${j.location} ${j.skills}`.toLowerCase();
    if (jf.q && !hay.includes(jf.q.toLowerCase())) return false;
    if (jf.status !== "All" && s !== jf.status) return false;
    if (jf.mode !== "All" && !j.mode.startsWith(jf.mode)) return false;
    if (jf.due === "Due by this week" && !(j.apply <= weekEnd && s === "Not applied")) return false;
    if (jf.due === "Follow-ups due" && !(j.follow <= today && ["Applied", "Messaged"].includes(s))) return false;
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
const GROUPS = {
  career: ["Career", () => C.map(l => card(l, "c" + l.id, "c" + l.id, l.id, `${l.plan} · ${l.when}`))],
  skills: ["Skill drills", () => S.map(l => card(l, "s" + l.id, "s" + l.id, l.id, `Skill drill · ${l.when}`))],
  fund: ["Fundamentals", () => F.map(l => card(l, "s" + l.id, "s" + l.id, l.id, `Fundamentals · ${l.when}`))],
  build: ["Build levels", () => L.map((l, i) => card(l, "l" + i, String(i), i, `Level ${i} · ${P[l.p][0]} · about ${l.wk}`))],
};
const groupOf = k => k[0] === "c" ? "career" : k.startsWith("sS") ? "skills" : k.startsWith("sF") ? "fund" : "build";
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
function viewYou() {
  app.innerHTML = `<div class="stack"><h1>You &amp; sync</h1>
    <section class="box pad stack" aria-labelledby="sync-h">
      <h2 id="sync-h">Move progress between devices</h2>
      <p class="lede">Your ticks live in this browser only. On the device you used last, copy your code. On the other device, paste it and load. Loading replaces that device's progress.</p>
      <div class="two">
        <div class="stack" style="--gap:10px"><h3>1. Copy from here</h3><button class="btn lime" type="button" id="x-copy">${I.copy}Copy my progress code</button>
          <a class="btn" id="x-file" download="route-tracker-backup.json" href="#">Download a backup file</a></div>
        <div class="stack" style="--gap:10px"><h3>2. Load on the other device</h3>
          <label class="field">Progress code<textarea id="x-in" placeholder="Paste a code that starts with RT1:"></textarea></label>
          <button class="btn ink" type="button" id="x-load">Load this code</button><p id="x-msg" role="alert"></p></div>
      </div>
      <details><summary>Start over</summary><p class="note" style="margin:8px 0">Clears every tick and job status on this device. Copy your code first if you might want it back.</p>
        <button class="btn" type="button" id="x-reset">Clear this device's progress</button></details>
    </section>
    <div class="profile stack">${document.getElementById("profile").innerHTML}</div></div>`;
  document.getElementById("x-copy").onclick = async () => { const c = encode(); try { await navigator.clipboard.writeText(c); toast("Code copied"); } catch (e) { const ta = document.getElementById("x-in"); ta.value = c; ta.select(); toast("Copy the selected code"); } };
  document.getElementById("x-file").onclick = e => { e.currentTarget.href = URL.createObjectURL(new Blob([JSON.stringify(st, null, 1)], {type: "application/json"})); };
  document.getElementById("x-load").onclick = () => {
    const raw = document.getElementById("x-in").value.trim(), msg = document.getElementById("x-msg");
    try {
      const obj = raw.startsWith("RT1:") ? JSON.parse(decodeURIComponent(escape(atob(raw.slice(4))))) : JSON.parse(raw);
      if (typeof obj !== "object" || !obj.day || !obj.jobs) throw new Error("shape");
      st = Object.assign(blank(), obj); save(); msg.className = ""; msg.textContent = "Loaded. Your progress from the other device is here now."; toast("Progress loaded");
    } catch (e) { msg.className = "err"; msg.textContent = "That code didn't load. Copy it again from the other device; it starts with RT1:."; }
  };
  const r = document.getElementById("x-reset"); let armed = false;
  r.onclick = () => { if (!armed) { armed = true; r.textContent = "Click again to clear everything"; r.classList.add("ink"); return; } st = blank(); save(); toast("Progress cleared"); viewYou(); };
}

// ---------- events ----------
app.addEventListener("change", e => {
  const el = e.target, ds = el.dataset;
  if (ds.day) { (st.day[ds.day] ||= {})[ds.k] = el.checked; save(); const was = window.scrollY; viewToday(ds.day); window.scrollTo(0, was); document.getElementById("ck-" + ds.k)?.focus(); if (el.checked && dayState(DAYS[dayIdx(ds.day)]).full) toast("Day done. See you tomorrow."); return; }
  if (ds.job) { (st.jobs[ds.job] ||= {}).status = el.value; save(); toast(`${ds.job}: ${el.value}`); el.closest(".job")?.classList.toggle("applied", el.value !== "Not applied"); return; }
  if (ds.step) { st.steps[ds.step] = el.checked; save(); el.closest("li").classList.toggle("on", el.checked); return; }
  if (ds.done) { const k = ds.done;
    if (k[0] === "l") { const i = +k.slice(1); st.done = el.checked ? [...new Set([...st.done, i])] : st.done.filter(x => x !== i); }
    else st.cdone = el.checked ? [...new Set([...st.cdone, k])] : st.cdone.filter(x => x !== k);
    save(); el.closest(".card").classList.toggle("done", el.checked); }
});
app.addEventListener("click", async e => {
  const b = e.target.closest("[data-review]"); if (!b) return;
  const k = b.dataset.review, txt = reviewText(k);
  try { await navigator.clipboard.writeText(txt); toast("Review request copied. Paste it to Claude."); }
  catch (err) { const box = app.querySelector(`[data-ta="${k}"]`); box.innerHTML = `<label class="field" style="margin-top:10px">Copy this text<textarea readonly></textarea></label>`; const ta = box.querySelector("textarea"); ta.value = txt; ta.select(); }
});

// ---------- router: #today, #day/YYYY-MM-DD, #days, #jobs[/J001], #route[/group|/cardId], #you ----------
function route() {
  const h = location.hash.slice(1) || "today", [v, arg] = h.split("/");
  const tab = v === "day" ? "today" : v;
  document.querySelectorAll(".nav a,.tabbar a").forEach(a => a.getAttribute("href") === "#" + tab ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
  if (v === "day") viewToday(arg);
  else if (v === "days") viewDays(arg);
  else if (v === "jobs") arg === "feed" ? viewFeed() : viewJobs(arg);
  else if (v === "route") { if (arg && GROUPS[arg]) { rg = arg; viewRoute(); } else viewRoute(arg); }
  else if (v === "you") viewYou();
  else viewToday();
  if (!arg) window.scrollTo(0, 0);
  document.title = `${tab[0].toUpperCase() + tab.slice(1)} · Route to 2 Cr`;
}
addEventListener("hashchange", route);
route();
}
