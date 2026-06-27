## 2026-06-27 - [Accessible Custom Button Groups]
**Learning:** Custom button groups acting as radio-like options without arrow-key navigation should avoid using native `<label>` elements, `role="radiogroup"`, and `role="radio"`. They fail screen reader semantics and WAI-ARIA guidelines if keyboard controls aren't fully implemented.
**Action:** Use `<div role="group" aria-labelledby="...">` to wrap the group, an `id` on the text description, and `aria-pressed` on standard buttons to indicate active states instead.
