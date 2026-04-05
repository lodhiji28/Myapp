## 2024-04-05 - Custom UI Component Accessibility

**Learning:** When building custom radio groups or toggles using native HTML elements (like `div` and `button`) styled with Tailwind CSS, screen readers cannot automatically infer the semantic structure. They just see generic buttons inside a generic container.
**Action:** Always manually add explicit ARIA attributes: `role="radiogroup"` on the container, and `role="radio"`, `aria-checked`, and `aria-labelledby` on the individual option buttons to ensure proper screen reader accessibility.
