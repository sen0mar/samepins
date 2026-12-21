# Product: discovery requirements (home, filters, preview)

**F04 Home + country pages.** As a visitor, I want to see featured guides and browse by country so that I find trip ideas quickly.
- The home page lists recent and top-rated guides with cover, title, length, budget, price, rating and Trusted badge.
- Each country with guides has its own server-rendered, cached page (per UI language).
- Empty or near-empty states look intentional at launch, when there are few guides.

**F05 Filters + sort.** As a visitor, I want to filter guides so that I only see trips that fit me.
- Filters: country, length (days), budget range per person (under €300, €300–600, €600–1,000, €1,000–2,000, over €2,000), travel style, season (month of travel). They can be combined.
- Sort by newest, top rated, price.
- Filters are kept in the URL so a filtered list can be shared.

**F06 Guide preview.** As a visitor, I want a rich preview so that I can decide whether to buy.
- Chosen preview stops show everything (name, notes, price, exact pin, all photos).
- Other stops show only day + city with blurred photos, and the API never sends their hidden details.
- Title, cover, summary, length, trip budget, travel style, season, price, seller + badge, rating and reviews are visible.
- The page is mobile-first and has a clear buy button above the fold.
- "Online only" and "All sales are final, except if a guide isn't as described" are shown next to the price.
- Previews are visible worldwide; outside the EU, "Buy" is replaced by a short "not available in your country yet" message.
