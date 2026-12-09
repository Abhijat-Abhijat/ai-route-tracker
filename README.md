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

## Files
- `index.html`, `styles.css`, `app.js`: the site.
- `data/plan.js`, `data/jobs.js`, `data/days.js`: the content. Edit these to change the plan.
- `assets/fonts`: self-hosted Archivo and JetBrains Mono.

