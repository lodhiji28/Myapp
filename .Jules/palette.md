## 2026-06-28 - Semantics for Custom Button Groups
**Learning:** The application frequently builds custom selection controls using buttons instead of native radio inputs, but they lack proper ARIA grouping, labels, and state indicators.
**Action:** For custom button groups without arrow-key navigation support, use `role="group"` on the container and `aria-pressed` on standard buttons to comply with WAI-ARIA guidelines, rather than `role="radiogroup"`. Ensure proper grouping semantics using `<div id="...">` with `aria-labelledby` instead of an orphaned `<label>` element.
