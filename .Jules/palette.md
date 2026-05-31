## 2024-05-24 - Accessible Toggle Groups
**Learning:** Using `role="radiogroup"` without arrow-key navigation can trap keyboard users or cause confusion since screen readers expect specific keyboard behaviors for standard radio groups.
**Action:** When building custom toggle button groups that rely on standard tab/enter/space navigation, use `role="group"` on the container and `aria-pressed="true|false"` on the buttons instead of radio semantics. Ensure the group container has `aria-labelledby` pointing to a labeling element (`<div id="...">`, not an orphaned `<label>`).
