## 2024-05-24 - Semantic Button Groups
**Learning:** Using `role="radiogroup"` and `role="radio"` requires implementing custom arrow-key navigation logic, which is often missing in custom UI components built with React and Tailwind. Using an orphaned `<label>` to label a `<div>` is also semantically invalid.
**Action:** For custom button groups without arrow-key support, use `<div role="group" aria-labelledby="...">` on the container and `aria-pressed={isSelected}` on standard `<button>` elements to properly convey state to screen readers while relying on native focus management.
