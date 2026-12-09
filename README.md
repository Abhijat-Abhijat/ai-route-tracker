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
- **Today** shows the day's morning, evening and outreach tasks; tick each when done.
- **Days** shows all 91 days; tap one to open it.
- **Jobs** has all 102 roles with filters and a status for each.
- **Route** has every level, skill drill, fundamentals drill and career stage, with steps, links, interview questions and the review request.
- **You & sync**: progress lives in each browser. Copy your progress code on one device and load it on the other.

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
