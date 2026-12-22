# Frontend: open questions

## Open questions

- Does iOS keep GPS/EXIF when it converts HEIC → JPEG in the file picker? (Tech stack; test on a real iPhone.) *(Verify while coding.)*
- ~~Final product name (trademark and domain check).~~ → **Decided 20 Dec 2026:** **Samepins**, domain `samepins.com` (Namecheap). `.com`, `.eu`, `.fr`, `.it`, `.net`, `.io` were free, and TMview (EU + national registers) showed no conflicting mark on 20 Dec 2026. Keep the name in one setting plus the locale files.
- ~~ES/IT translations of the waiver checkbox (lawyer).~~ → **Decided 20 Dec 2026:** draft the translations now; the lawyer reviews them before live mode ⚖️. No live sales in a language whose wording hasn't been reviewed.
- Autosave conflicts across two tabs: last write wins at MVP (backend open question). *(Tune: only if users report lost edits.)*
- Is the `web` pod's SSR RAM within budget? Measure; fallback = publish-time pre-rendering (no frontend change: the same route modules render the files). *(Verify while coding.)* First reading (22 Dec 2026, k3d, home page only, after 500 page renders): 43 MiB, under the ~100–150 MB planned; still open until guide pages and the map exist (`infra/open-questions.md`).
- How do public pages reach the **120 kB** first-load JS goal (`quality.md` "Performance budgets")? Measured **178 kB gzip** in step 1.4 (22 Dec 2026); CI caps it at 185 kB meanwhile (user decision). React + React Router alone are ≈ 100 kB; candidates: keep Zod out of public pages (contracts without schemas in the browser), lighter i18n, TanStack Query only on app pages. Lighthouse mobile already scores 100 (LCP 0.9 s). Also: the Fontsource file with both weight and width axes (`standard`) is **131 KB** for Latin, not the ~70 KB estimated (no file has the opsz axis too). *(Decide before launch; measure on a real phone.)*
