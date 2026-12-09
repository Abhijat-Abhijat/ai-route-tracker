// node --test scripts/
import test from "node:test";
import assert from "node:assert/strict";
import {isAiRole, fits, hnHeader} from "./fetch-jobs.mjs";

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
