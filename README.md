# Route to 2 Cr: daily tracker

A static site (no build step) combining the AI engineer route and the 13-week job sprint.

## Publish on GitHub Pages
1. Create a new repository on GitHub, for example `route-tracker`.
2. In this folder run:
   ```
   git init
   git add .
   git commit -m "Route tracker"
   git branch -M main
   git remote add origin https://github.com/<your-username>/route-tracker.git
   git push -u origin main
   ```
3. On GitHub: Settings → Pages → Build and deployment → Source: "Deploy from a branch", Branch: `main`, folder `/ (root)`. Save.
4. After a minute the site is live at `https://<your-username>.github.io/route-tracker/`.

## Use it
- **Today** shows your next morning, evening and outreach task. Anything left unticked carries over to the next day; tick one early and the next one in the plan appears straight away. The tick still counts for the day it was planned for. Press **Skip** to drop a task without doing it; it stops coming back but doesn't count as done. Open that day from Days to unskip it.
- **This week** (on Today) counts applications, replies, interviews and LeetCode problems since Monday against weekly targets (15, 2, 1, 14). Counts start from when you set a job status or tick a task, so earlier activity isn't included. Change targets in `TARGETS` in app.js.
- **Follow-ups due** (on Today) lists jobs still at Applied or Messaged 5 days after you set that status. Send a short note, then set the status to Followed up and the job drops off the list.
- **Revision due** (on Today): when you tick a morning task, its LeetCode problems come back 3, 7 and 21 days later. Solve each again from a blank editor. **Got it** moves it to the next gap; **Couldn't** brings it back in 3 days. After three passes it's learned and stops coming back.
- **Interviews** (Jobs → Interviews): log each round with the questions asked and what went badly. The last three weak spots show on Today.
- **Offers** (Jobs → Offers): add each offer and compare them side by side: fixed pay, estimated in-hand a month, variable, joining bonus, year-1 total, where you'd work, notice buyout and learning. Lime marks the best in each row; ✓ means at least ₹80,000 a month in hand. In-hand is an estimate (new tax regime, FY 2025-26 slabs, ₹1,800/month PF); check the salary breakup.
- **Days** shows all 91 days; tap one to open it.
- **Jobs** has all 102 roles with filters and a status for each.
- **Route** has every level, skill drill, fundamentals drill and career stage, with steps, links, interview questions and the review request. **Route → Messages** has 7 copy-paste messages for referrals, follow-ups, thank-yous and offers, each with when to send it and what to do next.
- **Monthly review** (Growth, and a prompt on Today in the first week of each month): four questions about last month next to its numbers. Save it, then **Copy for Claude** to get the plan adjusted. Your focus for the month shows on Today.
- **Pay ladder** (Growth): add a point each time your fixed pay changes; the chart plots it against the plan's targets (₹10 L, $80k, $140k, ₹2 Cr at ₹88/$, dated from the long plan) and says whether you're on track. A table view has the same numbers.
- **Proof list** (Growth): shipped projects, posts, merged PRs and talks with links and what each shows. **Copy as resume bullets** turns it into a list for your resume.
- **You & sync**: progress lives in each browser. Copy your progress code on one device and load it on the other. Today reminds you to download a backup file every 7 days; to restore, pick that file under "Or load a backup file".

## Live job feed (free)
**Jobs → Live feed** lists AI engineering roles that are remote from India or in Delhi-NCR. A GitHub Action ([.github/workflows/job-feed.yml](.github/workflows/job-feed.yml)) refreshes it every 3 hours from:
- company career pages on Greenhouse, Lever and Ashby (edit the list in `scripts/companies.json`),
- the current Hacker News "Who is hiring" thread,
- Remote OK and Remotive.

LinkedIn, Naukri and Wellfound have no free API and forbid scraping, so set up their own job alerts instead.

Setup, once the repo is on GitHub:
1. Actions tab → enable workflows → **Job feed** → Run workflow, to test it.
2. Phone alerts (optional): install the ntfy app, subscribe to a hard-to-guess topic such as `abhijat-jobs-x7k2q9`, and add it as the repository secret `NTFY_TOPIC` (Settings → Secrets and variables → Actions). Every run that finds new roles sends one notification.

Run it locally with `node scripts/fetch-jobs.mjs`; test the filters with `node --test scripts/`.

## Files
- `index.html`, `styles.css`, `app.js`: the site.
- `data/plan.js`, `data/jobs.js`, `data/days.js`: the content. Edit these to change the plan.
- `data/days-long.js`: the long plan, day by day to the ₹2 Cr offer, built by `node scripts/build-long-days.mjs`. When an offer comes earlier or later, change its date in `M` at the top of that script and re-run it.
- `data/feed.js`: the live feed, written by `scripts/fetch-jobs.mjs`. Don't edit by hand.
- `assets/fonts`: self-hosted Archivo and JetBrains Mono.
