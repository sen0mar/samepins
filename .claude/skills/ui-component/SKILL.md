---
name: ui-component
description: Create a React component or feature piece in apps/web with a test, accessibility check and Storybook story. Use when building UI.
argument-hint: "[component name]"
---
# UI component: $ARGUMENTS

Read the `docs/MAP.md` rows "Web app" (area basics) and "New UI component".

1. **Place it:** a building block → level-1 feature; a domain screen part → level-2 feature; a primitive → `components/ui` (shadcn). Export through the feature's `index.ts` only.
2. **Test first** (Vitest + Testing Library + MSW): what the user sees and does, plus a `vitest-axe` check. Check states: loading, empty, error, success.
3. **Logic in a hook** (`use-*.ts`) with its own test. The component only displays.
4. **Build it** with design tokens (`design/tokens.css`) and i18n keys for every string (EN/ES/IT/FR). Mobile-first, from 320 px wide. Keyboard and screen reader friendly.
5. **Storybook story** (for `components/ui` and shared feature components): each state, light and dark.
6. Keep it within limits: component file ≤ 150 lines (warning), function ≤ 50 lines. Split before you reach them.
