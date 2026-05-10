## 2026-05-10 - Accessible Button Groups
**Learning:** Custom button groups without arrow-key navigation should use role="group" and aria-pressed on standard buttons instead of role="radiogroup", and avoid orphaned <label> elements.
**Action:** Use <div id="..."> with aria-labelledby and role="group" along with aria-pressed for custom toggle button groups.
