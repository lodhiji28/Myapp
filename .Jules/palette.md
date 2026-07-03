## 2024-03-24 - Accessibility Fix for Custom Button Groups
**Learning:** In custom UI components built with Tailwind (like button groups acting as radio options but without arrow-key navigation support), using `<label>` without an associated input is semantically incorrect and invalid HTML.
**Action:** Use `role="group"` on the container with `aria-labelledby` pointing to a `<div id="...">` (instead of a `<label>`). Additionally, use `aria-pressed` on the standard buttons to correctly indicate their active state to screen readers.
