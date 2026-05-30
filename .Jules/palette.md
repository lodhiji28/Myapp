## 2026-05-30 - Custom Button Groups
**Learning:** Orphaned `<label>` elements were incorrectly used to describe groups of custom buttons, breaking screen reader association.
**Action:** Replace orphaned `<label>`s with `<div id="...">`, apply `role="group"` to the container with `aria-labelledby`, and use `aria-pressed` on standard buttons.
