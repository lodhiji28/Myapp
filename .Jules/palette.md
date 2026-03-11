## 2025-03-03 - [UX Improvement] Ensure Radio Groups Are Accessible

**Learning:** When building custom component groups like visual radio buttons using `<div>` and `<button>` elements styled by Tailwind CSS, standard accessibility features (like proper group labeling and radio button semantics) are easily lost if generic `<label>` elements are used improperly as section headers without clear ID bindings. Screen readers fail to associate the grouped options, and focus outlines are missing by default.

**Action:** Always wrap custom radio choices in a container with `role="radiogroup"` and `aria-labelledby="id-of-label"`. In addition, ensure that each selectable child has `role="radio"`, `aria-checked` bindings to its respective state variable, and explicit focus utility classes (e.g., `focus-visible:outline-none focus-visible:ring-2 ...`) so that keyboard users can navigate and distinguish selected elements seamlessly.
