# Agent Guidance

All development agents working in this repository must follow [docs/ENGINEERING_RULES.md](docs/ENGINEERING_RULES.md).

In particular, avoid hard-coding user information, domain thresholds, product policy, repeated labels, visual state colors, environment settings, or other values likely to change. Prefer shared configuration, semantic tokens, application state, and locale-aware formatters.

## Design system source of truth

[`src/styles/_tokens.scss`](src/styles/_tokens.scss) is the source of truth for the product's visual foundations. Use its existing tokens for color, typography, spacing, radii, shadows, borders, and motion before introducing any new value.

- Do not add one-off colors, font weights, font sizes, margins, padding values, or similar visual constants in component styles.
- Do not create a component-specific token when an existing token or scale step already expresses the same role.
- Treat the palette, type scale, and spacing scale as intentionally limited. New screens and components should compose the established vocabulary, not expand it by default.
- Add or change a foundational token only when it represents a distinct, reusable need that the current system cannot express. Keep that decision centralized in `_tokens.scss` and use the token everywhere the role appears.
- When a design reference contains near-duplicate values, normalize them to the closest existing token instead of importing the inconsistency.
- Preserve semantic meaning: prefer role tokens over raw palette tokens where a role token exists.

The design system will continue to evolve, but expansion must be deliberate and centralized. Consistency across the product takes priority over locally matching an isolated component or mockup.

Author SCSS as readable, Prettier-formatted source. Use clear nesting for related component descendants and states without exceeding the configured nesting limit. Never edit or commit generated CSS or source maps; Vite produces minified production CSS in the ignored `dist/` directory.

Product and design context is documented in [PRODUCT.md](PRODUCT.md).
