## 2025-03-09 - Accessible Custom Button Groups
**Learning:** Orphaned `<label>` elements used to label custom button groups in React lack proper semantic association, confusing screen readers. Using `role="radiogroup"` with native buttons causes conflicts.
**Action:** Use a `<div id="...">` for the label text, wrap the buttons in a container with `role="group"` and `aria-labelledby="..."` pointing to the div's ID, and use `aria-pressed={boolean}` on the standard `<button>` elements to denote selection state.
