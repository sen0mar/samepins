---
name: explain
description: Explain parts of the app, files, tools or concepts of this project briefly and in beginner-friendly language. Use when the user asks what something is, what it does, how it works or why it's there. With HTML as the first argument, or when they ask for a page, it writes an illustrated HTML page into extra/explain/ instead of answering in chat.
argument-hint: "[HTML] [part, file, tool or concept] [another one] ..."
---
# Explain: $ARGUMENTS

The reader is a beginner learning by building this app. Goal: they understand it after one read. Only explain: change no file (the HTML page is the one exception).

Two ways to answer:
- **In chat** (default): follow this file.
- **As an HTML page:** the first word is `HTML` (any case), or the user asks for a page. The rest is what to explain. Do "Before answering", keep to "Style", and follow [html/guide.md](html/guide.md) instead of "The answer".

Nothing to explain in the arguments → ask which part, and suggest two or three that exist.

## Before answering
1. **Read the real thing.** Open the files involved and explain what they say today, not what such files usually say. For an app part, find its row in `docs/MAP.md` with `grep` and read only what the question needs.
2. **Separate built from planned.** The docs describe the full design; the code may not exist yet. Say which one you are describing.

## The answer
1. **Start with the answer:** one or two sentences saying what it is, in everyday words.
2. **Then only what helps**, in this order:
   - the problem it solves, or what would go wrong without it
   - what it does, as a short list; for a settings file, each setting that matters
   - a small example taken from this app
   - what it does *not* do, when it is easily confused with something else
3. **End with where to see it:** a link to the file, or one command to try and what it should show. For a planned part, link the design doc.

## Style
- Explain a technical word in a few words where it first appears, unless this conversation already explained it. Better still, leave it out if the idea works without it.
- Brief: about 100–300 words per part in chat (a page has its own limits). Cut history, rare options and side topics, but never a detail that would leave a wrong idea.
- Short sentences. Bold the key terms. A table only to compare things.
- An everyday comparison only when it makes the idea clearer, one at most.
- If a word has two meanings here (like "package"), say so first.
- If the question rests on a wrong idea, correct it kindly and directly.
- If something you read looks wrong or useless, say so in one line and leave the decision to the user.

Several parts → one heading each, in the order given, then one or two sentences on how they work together (skip this if they are unrelated). More than about five → one or two lines each, grouped by purpose, and offer to go deeper on any of them.
