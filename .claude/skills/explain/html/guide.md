# The HTML page

One self-contained page in `extra/explain/` (git-ignored, only on the user's laptop). The user chose this format (24 Dec 2026); a first version of 5,000 words was too long for them. Keep its look, its order and its length: only the content changes.

`build.mjs` adds the look (`page.css`), the interactions (`page.js`), the brand font and the colours. You write only the body. Don't add styles or scripts of your own to a page. If the format itself needs a new block, tell the user.

## Steps
1. **Read** the code, docs and pull requests the topic needs. Run a command before promising what it shows. It would change the repo or the user's data → try it in a throwaway clone in your scratchpad. Couldn't run it → take the result from the code and tell the user.
2. **Plan** before writing: the one sentence to remember, the main picture, and the sections (at most 6 numbered ones, so group if there are more).
3. **Write the body:** copy `starter.html` to your scratchpad and replace everything in it. Drop the blocks the topic doesn't need.
4. **Build**, from the repo root:
   `node .claude/skills/explain/html/build.mjs <scratchpad>/<topic>.html extra/explain/<topic>-explained.html`
   - It stops on a file, line or diagram box that doesn't exist. Fix the body, never the check.
   - It prints the first and last line of every excerpt: check each one starts and ends where you meant.
   - The file already exists → read it first. Same topic: update it. Another topic: choose another name.
   - In a git worktree, write to the `extra/explain/` of the main checkout: a worktree's own is lost with it.
5. **Look at it:** `node .claude/skills/explain/html/look.mjs <page> <scratchpad>/look` clicks and opens everything at desktop and phone width, and reports errors. Then view both screenshots yourself: no text over a line or another text, no box alone on a row.
6. **Answer in chat** in a few lines: the main idea, a link to the file, its `file://` address, anything you couldn't check and anything that looked wrong. Leave the page open for the user.

To change a page later when the body is gone, edit the HTML in `extra/explain/` directly. The font is one huge line: read it with `cut -c1-600`.

## The page, from top to bottom
| Part | What it does |
|---|---|
| **Header** | "… explained", then two or three sentences that already answer the question |
| **Main picture** | On top, before any detail. Something moves between parts (a click, a payment, a commit)? The interactive "Follow one …" diagram. Nothing moves? A drawing |
| **Menu** | `{{menu}}`: built from the sections, stays on screen |
| **Overview** | The idea in one short paragraph, then where things live: one row per section, not every folder. Not a file (a GitHub setting)? Say where in plain words |
| **Numbered sections** | One per step or part, each with its own colour, all in the same order (below) |
| **Try it** | What the sections didn't show: the commands in order from zero, addresses, and one safe thing to break or be refused, with its repair. Never something that could lose work. Leave it out if there is nothing to run |
| **What comes next** | What isn't built yet, and what will use this |
| **Footer** | The date, where the facts come from, the pull requests |

**Inside a numbered section:**
1. The **lead**, one or two sentences: what it is and why it exists. Someone who reads only the leads must understand the whole topic.
2. **One** picture: `flow` for an order, `cards` for 2 to 4 things side by side, a drawing for who talks to whom.
3. Three or four **bullets**, each opening with its key words in bold.
4. **A command** and "You should see …", if there is one.
5. **The code, folded**, if there is any: one or two real excerpts of 5–20 lines that show the idea, with notes beside them. Prefer short lines: long ones need sideways scrolling. The title says what you'll see: "See the code: a test proving the API can't change the structure".

What must be understood stays visible. Only proof and detail go in a fold.

## Length
- A phase, a whole part of the app or a process across several tools: 1,000–1,700 words. One file, tool or concept: 400–900 words and 2–4 sections. The builder warns over 1,800.
- To shorten, cut in this order: repeats, side topics, extra excerpts, comparison tables. Merge "the problem it solves" into the lead. No glossary, no quiz, no full folder tree.
- Never cut something whose absence leaves a wrong idea.

## Words
- "Style" in `SKILL.md` applies. Explain a term once, where it first appears, in the same sentence.
- Say what a thing does for this app before giving its technical name.
- Concrete over general: "port 5432, only from this laptop", not "configured securely".
- Mark what is planned: "for photos, later".

## Shortcuts
| Write | Get |
|---|---|
| `{{menu}}` | The menu. Every `<section>` needs an `id` and a `data-nav` label |
| `[[apps/api/]]`, `[[lefthook.yml\|the hooks]]` | A link to the file or folder on GitHub (plain text if it isn't pushed yet) |
| `{{code compose.yaml 7-24}}` | Those lines of the real file, coloured, with a link. Never type code by hand |
| `{{cmd pnpm dev}}` | A command with a Copy button. One command each |
| `{{pin 3}}` | A small numbered pin in the colour of section 3 (1–6) |
| `{{pr 19}}` | A link to a pull request |

`extra/` isn't on GitHub: name its files with `<code>`, no link. Never show a secret or anything from `.env`.

## The interactive diagram
JSON inside `<div class="trace">`:
- `boxes`: 2 to 4, in order from left to right: `"id": ["Name", "detail"]` (at most 12 and 15 characters).
- `scenarios`: 1 to 3, shown as buttons. The normal case first, then what changes, then what happens when something fails. `"off"` only when a box is down (Postgres is stopped), not when something is refused.
- `steps`: 3 to 6 per scenario. `"go": "a>b"` lights the arrow from a to b, `"go": "a"` only the box, for work done inside it. `says`: the label on the arrow (at most 16 characters; only with an arrow). `file`: where it happens in the code. `"bad": true` turns the arrow or the box red: a refusal, an error.
- `label`: the same picture in words, for screen readers.

## Drawings
Inline SVG in a `figure`, inside `<div class="scroll">`, with `role="img"` and an `aria-label` that says the same thing.
- Colours only from the page's variables, so dark mode works: `currentColor` for lines and text, `var(--card)` boxes, `var(--soft)` areas, `var(--pri)` and `var(--tint)` for the one thing to notice, `var(--bad)` for what is blocked.
- Text at least 13 units high in a 900-wide `viewBox`, with `style="min-width:720px"` so phones scroll it instead of shrinking it.
- Arrows start and end at box edges, and never cross a label. At most about 8 boxes.
- The caption adds the one conclusion to draw from it.
