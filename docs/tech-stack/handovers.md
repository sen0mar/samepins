# Tech stack: architecture change (history)

## ⚠️ Architecture change to apply (main thread)

> **Applied on 20 Dec 2026: kept for history.** Every item below was checked against its target doc; missing ones were added then.

**Public pages are server-side rendered (SSR) and cached.**
- What changes:
  - A small **`web` pod** (React Router v7 on Express, 1 replica, ~100–150 MB RAM) renders HTML for the public pages: home, guide pages, seller profiles.
  - **CloudFront gets the node as a second origin** for these HTML routes. It caches them (`s-maxage` + `stale-while-revalidate` / `stale-if-error`), so the node rarely renders.
  - JS, CSS and images stay on S3. App pages (editor, account, checkout) render in the browser only.
- Why: a plain SPA ranks badly on Google and gives empty social link previews.
- Cost: €0 extra.
- RAM: the cluster estimate goes from ~1.4–1.6 GB to **~1.5–1.7 GB of 2 GB**.
- Fallback if RAM is too tight: pre-render guide pages to S3 when they are published.
- Separation stays intact: the `web` pod is **stateless** (no data, no sessions; it calls the API through the internal k8s service). It is rebuilt with the server like the API and can scale or move (more replicas, own node, Fargate, behind the Stage 3 ALB) on its own. CloudFront reaches it through a hostname pointing at the Elastic IP, so replacing the server changes nothing in CloudFront.
- **Cache rule:** server-rendered public HTML must be identical for every visitor. User-specific parts (logged-in header, "you own this guide") load in the browser, so CloudFront never caches or leaks personal data.
- `stale-if-error` keeps cached public pages online when the server is down, so they stay up longer than the API.
