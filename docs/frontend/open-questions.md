# Frontend: open questions

## Open questions

- Does iOS keep GPS/EXIF when it converts HEIC → JPEG in the file picker? (Tech stack; test on a real iPhone.) *(Verify while coding.)*
- ~~Final product name (trademark and domain check).~~ → **Decided 20 Dec 2026:** **Samepins**, domain `samepins.com` (Namecheap). `.com`, `.eu`, `.fr`, `.it`, `.net`, `.io` were free, and TMview (EU + national registers) showed no conflicting mark on 20 Dec 2026. Keep the name in one setting plus the locale files.
- ~~ES/IT translations of the waiver checkbox (lawyer).~~ → **Decided 20 Dec 2026:** draft the translations now; the lawyer reviews them before live mode ⚖️. No live sales in a language whose wording hasn't been reviewed.
- Autosave conflicts across two tabs: last write wins at MVP (backend open question). *(Tune: only if users report lost edits.)*
- Is the `web` pod's SSR RAM within budget? Measure; fallback = publish-time pre-rendering (no frontend change: the same route modules render the files). *(Verify while coding.)*
