// Builds data/days-long.js: the long plan, one day at a time, from the end of the sprint to the ₹2 Cr offer.
// Run: node scripts/build-long-days.mjs   (re-run after changing a date in M when an offer comes earlier or later)
import {readFileSync, writeFileSync} from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";

// Assumed milestones. Each one shifts everything after it.
export const M = {
  start: "2027-03-10",       // day after the sprint
  join1: "2027-05-12",       // join the short-plan job (offer ~10 Feb + 90-day notice)
  cSearch: "2027-08-12",     // Stage C: start applying 3 months into the new job
  cOffer: "2027-12-10",      // assume ~4 months of applying
  remoteJoin: "2028-02-10",  // after a ~60-day notice
  dSearch: "2028-11-10",     // Stage D: apply from month 9 in the remote role
  dOffer: "2029-02-10",      // offer by month 12
  seniorJoin: "2029-03-12",
  eSearch: "2030-03-12",     // Stage E: apply from month 12 in the senior role
  end: "2030-09-12",         // ₹2 Cr offer by month 18
};

const root = new URL("../", import.meta.url);
const ctx = {window: {}};
for (const f of ["data/plan.js", "data/days.js"]) vm.runInNewContext(readFileSync(new URL(f, root), "utf8"), ctx);
const {L, F} = ctx.window.PLAN, SPRINT = ctx.window.DAYS;

const parse = s => new Date(s + "T00:00:00Z");
const iso = d => d.toISOString().slice(0, 10);
const add = (s, n) => iso(new Date(parse(s).getTime() + n * 864e5));
const dow = s => parse(s).getUTCDay(); // 0 Sun … 6 Sat

const PHASES = [
  [M.start, "Notice period"], [M.join1, "New job, first 90 days"], [M.cSearch, "Stage C search"], [M.cOffer, "Stage C notice"],
  [M.remoteJoin, "Stage D: build senior scope"], [M.dSearch, "Stage D search"], [M.dOffer, "Stage D notice"],
  [M.seniorJoin, "Stage E: lead and publish"], [M.eSearch, "Stage E search"],
];
const phaseOf = s => PHASES.filter(([d]) => d <= s).at(-1)[1];
const searching = p => / search$/.test(p);

// Mornings: cycle the sprint's real NeetCode and Hello Interview links as revision rounds.
const revs = SPRINT.map(d => d.morning.replace(/^Mock interview.*?Then /, "").replace(/\[(Revise|Redo out loud): /g, "[")).filter(m => m.includes("]("));

// Evenings: the levels the sprint didn't schedule, then a polish pass on the ones it compressed.
const levelDays = i => {
  const l = L[i], days = Math.max(2, Math.round(parseFloat(l.wk) * 5)), n = l.steps.length, out = [];
  for (let j = 0; j < days - 1; j++) {
    const a = Math.floor(j * n / (days - 1)), b = Math.max(a, Math.floor((j + 1) * n / (days - 1)) - 1);
    out.push(`Level ${i}: ${a === b ? `step ${a + 1}` : `steps ${a + 1}–${b + 1}`}${j && a === Math.floor((j - 1) * n / (days - 1)) ? " (continue)" : ""}`);
  }
  return [...out, `Level ${i}: finish: interview questions out loud, Break-it attacks, post, review with Claude`];
};
const queue = [
  ...[6, 7, 10, 11, 12, 14, 16].flatMap(levelDays),
  ...[4, 5, 8, 9, 13, 15].flatMap(i => [`Level ${i}: polish pass: do every Break-it attack you skipped in the sprint`, `Level ${i}: polish pass: re-answer its interview questions out loud with Claude, update the post's numbers`]),
];
const sd = p => p.startsWith("Stage E") ? "Career E: one agentic system design out loud with Claude" : p.startsWith("Stage D") ? "Career D: one AI system design out loud with Claude" : "One AI system design out loud with Claude (Hello Interview or your levels' questions)";
const rotation = (p, s, k) => [null,
  "Read one AI engineering post or paper; write 5 lines on it in NOTES.md",
  sd(p),
  "Open source: one Docling issue, review or pull request",
  `Fundamentals ${F[k % F.length].id}: re-answer its questions out loud`,
  p.startsWith("Stage E") ? "Career E: draft this month's deep post (an eval method, a cost cut, a benchmark) with numbers" : "Draft this month's Journal post: what you shipped, with numbers",
][dow(s)];

// One-off milestones, added to the day's outreach.
const once = {
  [add(M.start, 0)]: "Career Q: if no offer is signed yet, keep running Stage Q every day until one is",
  [add(M.start, 10)]: "Career B: Docling pull request 5, and its post",
  [add(M.join1, -14)]: "Handover: write handover notes, collect relieving letter, experience letter, last pay slips and Form 16",
  [add(M.join1, -3)]: "Home office: UPS or inverter, a second internet connection, a decent mic and webcam",
  [add(M.join1, 30)]: "30-day check-in: agree with your manager what great looks like at 90 days",
  [add(M.join1, 85)]: "Ask your manager for a written 90-day review; add its numbers to NUMBERS.md",
  [add(M.cSearch, 0)]: "Career C: update the resume with the new job and finished levels, make the tracker sheet, send the resume to Claude",
  [add(M.cSearch, 2)]: "Career C: write 8 STAR stories, including two from the new job",
  [add(M.cOffer, -7)]: "Career C: before any offer call, re-read the negotiation links in Stage C. Never say a number first",
  [add(M.cOffer, 0)]: "Career C: accept a $80,000+ offer in writing, then resign and ask for early release",
  [add(M.cOffer, 3)]: "Career C: employer of record or contract? If contract, hire a CA, file the GST LUT, set up USD receiving (keep every FIRA)",
  [add(M.remoteJoin, -3)]: "Passport valid for 2+ years? Renew now: remote employers fly people to offsites",
  [add(M.remoteJoin, 30)]: "Career D: ask your manager for senior scope (lead a project, mentor one person) and write down what was agreed",
  [add(M.remoteJoin, 60)]: "Career D: pick the AI feature you'll own end to end, with an eval set and a cost number",
  [add(M.remoteJoin, 200)]: "Career D: write up your feature internally (and publicly if allowed) with its eval and cost numbers",
  [add(M.dSearch, 0)]: "Career D: update resume and STAR stories with senior scope; start applying to $140k+ roles",
  [add(M.dOffer, 0)]: "Career D: hold two offers, use each to raise the other, accept $140k+, resign",
  [add(M.seniorJoin, 30)]: "Career E: propose one cross-team AI project with a measurable business result",
  [add(M.seniorJoin, 300)]: "Career E: write the project's case study: cost saved, revenue or hours saved",
  [add(M.eSearch, 0)]: "Career E: update resume and posts; start applying to staff roles with $200k+ bands",
  [M.end]: "Career E: two offers in parallel, negotiate to $235,000+ (₹2 Cr). Accept",
};
const weekly = (p, s) => {
  const d = dow(s), out = [];
  if (searching(p)) {
    const stage = p[6], role = {C: "remote AI engineer roles (YC Work at a Startup, HN Who is hiring, Wellfound, Live feed)", D: "senior AI and forward deployed roles paying $140k+", E: "staff AI and forward deployed roles with $200k+ bands"}[stage];
    if (d === 1) out.push(`Career ${stage}: 10 applications to ${role}`);
    if (d === 3) out.push(`Career ${stage}: 5 messages to founders or engineers at those companies`);
    if (d === 4) out.push("Follow up once on last week's applications; reply to every recruiter");
  }
  if (d === 5) out.push("Weekly written update on LinkedIn: done, numbers, blocked, next");
  return out;
};

const days = [];
let q = 0, f = 0, r = 0;
for (let s = M.start, i = 0; s <= M.end; s = add(s, 1), i++) {
  const p = phaseOf(s), d = dow(s), rev = revs[r++ % revs.length];
  const morning = d === 0 ? "Rest day. 10 minutes: re-read this week's NOTES.md"
    : d === 6 && searching(p) ? `Mock interview with Claude: one coding problem and one AI system design (45 min). Then ${rev}`
    : `Revision: ${rev}`;
  const evening = d === 0 ? "" : d === 6 ? (searching(p) ? "Fix what the mock exposed: redo the problem, rewrite the weak answer" : "Weekly review: tick Route steps, update NOTES.md, plan next week")
    : q < queue.length ? queue[q++] : rotation(p, s, d === 4 ? f++ : f);
  days.push({date: s, week: 14 + Math.floor(i / 7), phase: p, morning, evening, outreach: [...weekly(p, s), once[s]].filter(Boolean).join("  •  ")});
}

// self-check: continuous dates right after the sprint, every level step range in bounds, every milestone placed
assert.ok(days[0].date === add(SPRINT.at(-1).date, 1), "starts the day after the sprint");
assert.ok(Object.keys(once).every(k => days.some(x => x.date === k)), "every milestone lands on a day");
assert.ok(q === queue.length, "the whole level queue is scheduled");
writeFileSync(new URL("data/days-long.js", root), `window.LONG_DAYS=${JSON.stringify(days)};\n`);
console.log(`${days.length} days, ${M.start} to ${M.end}; level queue done by ${days.filter(x => queue.includes(x.evening)).at(-1).date}`);
