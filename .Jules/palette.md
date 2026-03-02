## 2026-03-02 - Floating UI Icon Button Accessibility
**Learning:** Found a common accessibility pattern where floating UI components (like the pen config modal) use icon-only close buttons lacking `aria-label` or `title` attributes, making them invisible or confusing to screen reader users. Also observed some input fields missing basic attributes like `type="text"`.
**Action:** Always verify floating overlays and absolute positioned utility buttons for proper ARIA attributes, as they often fall outside the main form structure and get overlooked.
