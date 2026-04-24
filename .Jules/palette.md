## 2024-04-24 - Custom Button Groups
**Learning:** Using `role="radiogroup"` and `role="radio"` without implementing arrow-key navigation logic creates a confusing "false promise" for screen reader users. Standard `<button>` elements only support `Tab` navigation by default.
**Action:** When styling standard HTML buttons as a group without custom keyboard logic, use `role="group"` with `aria-labelledby` on the container, and `aria-pressed` on the toggle buttons instead of radio roles to maintain WAI-ARIA compliance.
