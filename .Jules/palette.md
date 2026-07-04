## 2025-07-04 - Fix orphaned labels and improve custom button group semantics
**Learning:** Orphaned `<label>` elements for non-form elements (like a group of buttons acting as radio choices) are poor semantics. Replacing them with `<div id="...">` and using `role="group"` with `aria-labelledby` on the container, alongside `aria-pressed` on individual buttons, properly communicates the structure and state to screen readers.
**Action:** For custom button groups functioning as choice selections, use `role="group"` and `aria-pressed` instead of `role="radiogroup"` or orphaned labels.
