// node --test scripts/
import test from "node:test";
import assert from "node:assert/strict";
import {isAiRole, fits, hnHeader, pickReads} from "./fetch-jobs.mjs";

test("AI engineering titles only", () => {
  assert.ok(isAiRole("Senior AI Engineer"));
  assert.ok(isAiRole("Forward Deployed Engineer, Agents"));
  assert.ok(isAiRole("Machine Learning Engineer"));
  assert.ok(!isAiRole("Agentic Product Manager"));
  assert.ok(!isAiRole("Backend Engineer"));
  assert.ok(!isAiRole("Email Engineer")); // "ai" only as a whole word
  assert.ok(!isAiRole("Senior Engineering Manager, Atlas Agent Engine"));
});

test("remote-from-India or Delhi-NCR only", () => {
  assert.ok(fits("Remote - India"));
  assert.ok(fits("Gurugram"));
  assert.ok(fits("New Delhi, India"));
  assert.ok(fits("Remote"));
  assert.ok(fits("Worldwide", true));
  assert.ok(!fits("Remote - US"));
  assert.ok(!fits("San Francisco, CA"));
  assert.ok(!fits("Bangalore, India")); // on-site outside NCR
  assert.ok(!fits("USA", true));
  assert.ok(!fits("Sweden | Remote | Sweden (Remote)"));
  assert.ok(!fits("Remote - Washington D.C."));
  assert.ok(fits("Remote, Global"));
  assert.ok(fits("", true)); // Remote OK leaves location blank for worldwide roles
  assert.ok(fits("Bangalore, Karnataka", true, true)); // ATS says remote + India
});

test("HN header is the first line, decoded", () => {
  assert.equal(hnHeader("Acme | AI Engineer | REMOTE (India) &amp; EU<p>We build..."), "Acme | AI Engineer | REMOTE (India) & EU");
});

test("reads: AI stories with a link, a week kept, most upvoted first, no duplicates", () => {
  const h = (id, title, points, url = "https://x/" + id) => ({objectID: id, title, points, url, created_at: "2026-12-10T05:00:00Z"});
  const old = {title: "Old LLM post", url: "https://x/old", hn: "", points: 999, date: "2026-12-01"};
  const kept = {title: "Agents in prod", url: "https://x/2", hn: "", points: 50, date: "2026-12-08"};
  const r = pickReads([h("1", "New Claude model", 300), h("2", "Agents in prod", 120), h("3", "Rust 2.0 released", 900), h("4", "Ask HN: LLM tips", 400, null)], [old, kept], "2026-12-10");
  assert.deepEqual(r.map(x => [x.url, x.points]), [["https://x/1", 300], ["https://x/2", 120]]);
});
