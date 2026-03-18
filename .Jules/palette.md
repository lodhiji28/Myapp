
## 2025-03-18 - Added ARIA Roles and States to Custom Radio Buttons
**Learning:** Found a recurring pattern in `App.tsx` where standard `button` elements were visually grouped to function as radio inputs for "Design Template", "Color Palette", and "Branding Options". Screen readers do not inherently know these groups represent single-select choices, nor which option is active, without explicit `role="radiogroup"`, `role="radio"`, and `aria-checked` states.
**Action:** When creating custom single-select groups using generic elements (like `button` or `div`), always assign the parent `role="radiogroup"` with an `aria-label`, and the children `role="radio"` with dynamic `aria-checked` values. Also added `focus-visible` classes to support keyboard users.
