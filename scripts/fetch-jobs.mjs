// Pulls AI roles that are remote-from-India or in Delhi-NCR from free public job APIs into data/feed.js.
// Run: node scripts/fetch-jobs.mjs   (optional env NTFY_TOPIC: phone alert for new roles via ntfy.sh)
import {readFileSync, writeFileSync, existsSync} from "node:fs";
import {pathToFileURL} from "node:url";

const OUT = new URL("../data/feed.js", import.meta.url);
const COMPANIES = JSON.parse(readFileSync(new URL("companies.json", import.meta.url), "utf8"));
const CAP = 500;

const AI = /\b(ai|ml|llms?|genai|gen ?ai|generative|machine learning|deep learning|nlp|agentic|agents?|forward[- ]deployed|rag|mlops|inference)\b/i;
const ROLE = /\b(engineer|developer|scientist|architect|researcher|fde|swe|sde)s?\b/i;
const NOT_IC = /\b(manager|director|head|vp|vpe|lead[- ]?gen|sales|recruit\w*|account)\b/i;
const NCR = /\b(delhi|ncr|gurgaon|gurugram|noida)\b/i;
const HOME = /\b(india|apac|asia|anywhere|worldwide|global)\b/i;
const REMOTE = /\b(remote|wfh|work from home|anywhere|worldwide|global|distributed)\b/i;

export const isAiRole = title => AI.test(title) && ROLE.test(title) && !NOT_IC.test(title);
// Delhi-NCR in any mode; remote only if it names India/APAC/worldwide or no region at all ("Remote - US" is out).
const bare = loc => !loc.replace(/\b(remote|wfh|work from home|full[- ]?time|part[- ]?time|contract|hybrid|flexible)\b|[^a-z]/gi, "");
export const fits = (loc, remote = false, india = false) =>
  (remote && india) || NCR.test(loc) || ((remote || REMOTE.test(loc)) && (HOME.test(loc) || bare(loc)));

const decode = s => s.replace(/<[^>]+>/g, " ").replace(/&#x2F;/g, "/").replace(/&#x27;|&#39;/g, "'").replace(/&quot;/g, '"')
  .replace(/&gt;/g, ">").replace(/&lt;/g, "<").replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
// HN "Who is hiring" convention: first line is "Company | Role | Location | ...".
export const hnHeader = html => decode(html.split(/<p>/i)[0]);

const cap = s => s[0].toUpperCase() + s.slice(1);
const day = d => (d ? new Date(d) : new Date()).toISOString().slice(0, 10);
const get = async (url, opt = {}) => {
  const r = await fetch(url, {signal: AbortSignal.timeout(60000), headers: {"User-Agent": "route-tracker-job-feed"}, ...opt});
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
};
const job = (src, id, company, title, location, url, posted, via) => ({id: `${src}-${id}`.replace(/[^\w-]/g, "_").slice(0, 80), src, company, title, location, url, posted: day(posted), via});

const sources = [
  ...COMPANIES.greenhouse.map(c => [`gh-${c}`, async () => (await get(`https://boards-api.greenhouse.io/v1/boards/${c}/jobs`)).jobs
    .filter(j => isAiRole(j.title) && fits(j.location?.name || ""))
    .map(j => job(`gh-${c}`, j.id, j.company_name || c, j.title, j.location?.name || "", j.absolute_url, j.first_published || j.updated_at, "Career page"))]),
  ...COMPANIES.lever.map(c => [`lv-${c}`, async () => (await get(`https://api.lever.co/v0/postings/${c}?mode=json`))
    .filter(j => isAiRole(j.text) && fits([...new Set([j.categories?.location, ...(j.categories?.allLocations || [])])].join(" "), j.workplaceType === "remote", j.country === "IN"))
    .map(j => job(`lv-${c}`, j.id, cap(c), j.text, j.categories?.location || "", j.hostedUrl, j.createdAt, "Career page"))]),
  ...COMPANIES.ashby.map(c => [`ab-${c}`, async () => (await get(`https://api.ashbyhq.com/posting-api/job-board/${c}`)).jobs
    .filter(j => isAiRole(j.title) && fits([j.location, ...(j.secondaryLocations || []).map(s => s.location)].join(" "), j.isRemote, j.address?.postalAddress?.addressCountry === "India"))
    .map(j => job(`ab-${c}`, j.id, cap(c), j.title, j.location || "", j.jobUrl, j.publishedAt, "Career page"))]),
  ["remoteok", async () => (await get("https://remoteok.com/api")).slice(1)
    .filter(j => isAiRole(j.position || "") && fits(j.location || "", true))
    .map(j => job("remoteok", j.id, j.company, j.position, j.location || "Remote", j.url, j.date, "Remote OK"))],
  ["hn", async () => {
    const story = (await get("https://hn.algolia.com/api/v1/search_by_date?tags=story,author_whoishiring&query=who%20is%20hiring&hitsPerPage=5")).hits
      .find(h => /who is hiring/i.test(h.title));
    const hits = (await get(`https://hn.algolia.com/api/v1/search?tags=comment,story_${story.objectID}&hitsPerPage=1000`)).hits;
    return hits.filter(h => String(h.parent_id) === story.objectID && h.comment_text).map(h => [h, hnHeader(h.comment_text)])
      // HN headers aren't locations, so a bare "REMOTE" (usually US) isn't enough: it must name India, APAC or worldwide.
      .filter(([, head]) => AI.test(head) && (NCR.test(head) || (REMOTE.test(head) && HOME.test(head))))
      .map(([h, head]) => job("hn", h.objectID, head.split("|")[0].trim().slice(0, 60), head.split("|").slice(1).join("|").trim().slice(0, 160) || head.slice(0, 160), "See post", `https://news.ycombinator.com/item?id=${h.objectID}`, h.created_at, "HN Who is hiring"));
  }],
];
// Remotive asks for at most 4 calls a day; the workflow runs every 3 h, so call it on every other run.
if (new Date().getUTCHours() % 6 < 3 || process.env.FORCE_ALL) sources.push(["remotive", async () => (await get("https://remotive.com/api/remote-jobs")).jobs
  .filter(j => isAiRole(j.title) && fits(j.candidate_required_location || "", true))
  .map(j => job("remotive", j.id, j.company_name, j.title, j.candidate_required_location, j.url, j.publication_date, "Remotive"))]);

// Daily reads: the most upvoted AI stories on Hacker News, kept for a week so a missed day still has good ones.
const AI_READ = /\b(ai|llms?|gpt[\w.-]*|claude|gemini|openai|anthropic|agents?|agentic|rag|evals?|inference|transformers?|fine-?tun\w*|embeddings?|mcp|deepseek|llama|qwen|mistral)\b/i;
export const pickReads = (hits, prev = [], today = day()) => [...new Map([...prev, ...hits.filter(h => h.url && AI_READ.test(h.title))
  .map(h => ({title: h.title, url: h.url, hn: `https://news.ycombinator.com/item?id=${h.objectID}`, points: h.points, date: day(h.created_at)}))]
  .filter(r => r.date >= day(Date.parse(today) - 7 * 864e5)).map(r => [r.url, r])).values()].sort((a, b) => b.points - a.points).slice(0, 30);
const fetchReads = async prev => pickReads((await get(`https://hn.algolia.com/api/v1/search?tags=story&numericFilters=created_at_i>${Math.floor(Date.now() / 1000) - 2 * 86400},points>80&hitsPerPage=300`)).hits, prev);

const readPrev = () => existsSync(OUT) ? JSON.parse(readFileSync(OUT, "utf8").replace(/^window\.FEED=/, "").replace(/;\s*$/, "")) : {updated: "", jobs: []};

async function main() {
  const prev = readPrev(), seen = Object.fromEntries(prev.jobs.map(j => [j.id, j.seen]));
  const results = await Promise.allSettled(sources.map(([, f]) => f()));
  const failed = new Set(), jobs = [];
  results.forEach((r, i) => r.status === "fulfilled" ? jobs.push(...r.value) : (failed.add(sources[i][0]), console.warn(`skip ${sources[i][0]}: ${r.reason.message}`)));
  // A source that failed or was skipped this run keeps its last-known roles instead of wiping them.
  const ran = new Set(sources.map(([k]) => k));
  jobs.push(...prev.jobs.filter(j => failed.has(j.src) || !ran.has(j.src)));
  const today = day(), uniq = [...new Map(jobs.map(j => [j.id, {...j, seen: seen[j.id] || today}])).values()]
    .sort((a, b) => b.seen.localeCompare(a.seen) || b.posted.localeCompare(a.posted)).slice(0, CAP);
  const fresh = uniq.filter(j => !seen[j.id]);
  const reads = await fetchReads(prev.reads || []).catch(e => (console.warn("skip reads:", e.message), prev.reads || []));
  console.log(`${uniq.length} roles, ${fresh.length} new, ${failed.size} sources failed`);
  if (JSON.stringify([uniq, reads]) === JSON.stringify([prev.jobs, prev.reads || []])) return;
  writeFileSync(OUT, `window.FEED=${JSON.stringify({updated: new Date().toISOString(), jobs: uniq, reads})};\n`);
  // No alert on the first run, or it would announce every existing role as new.
  if (process.env.NTFY_TOPIC && prev.jobs.length && fresh.length) await fetch(`https://ntfy.sh/${process.env.NTFY_TOPIC}`, {method: "POST",
    headers: {Title: `${fresh.length} new AI roles`, Tags: "briefcase"},
    body: fresh.slice(0, 15).map(j => `${j.company}: ${j.title} (${j.location})`).join("\n")}).catch(e => console.warn("ntfy failed:", e.message));
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) await main();
