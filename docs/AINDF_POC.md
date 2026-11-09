# AINDF proof of concept

This is a local, AINDF-inspired subset for Button, Card, Dialog, Input, and Dropdown, not an AINDF-conformant implementation. No framework runtime or MCP service is installed.

Reference: [AINDF specification at revision 03675a777d839074a07ab48ccb16c432ec7801fe](https://github.com/0design/ai-native-design-framework/blob/03675a777d839074a07ab48ccb16c432ec7801fe/SPEC.md), draft 0.1.0. The local contract format deliberately adapts the ideas to existing React APIs; it does not validate against upstream schemas or impose their full layer hierarchy.

## Sources and generated output

- `src/styles/_tokens.scss` remains authoritative for visual values. The generator compiles it with Sass and extracts names, without duplicating values.
- `src/design-system/contracts/components.js` defines supported variants, descriptive classifications, slots, and accessibility guidance. Button and Input consume its variant mappings directly. Card retains its existing open composition API.
- `src/design-system/contracts/style-inputs.js` declares the existing dynamic color-swatch property, which is supplied in React. Generation verifies its named declaration still exists in the listed source.
- `docs/DESIGN_SYSTEM.generated.md` is generated agent documentation linked from AGENTS.md. Do not edit it manually.

Run `npm run design-system:generate` after editing tokens or contracts. `npm run check` includes a stale-document check, stylesheet token-reference checks, contract linting, negative tests, and the production build.

## Enforced scope

ESLint checks default imports of these shared components, including renamed imports. It rejects statically known invalid variants, missing or empty literal Input labels, children supplied to non-select Inputs, and invalid direct JSX elements in a select slot. Runtime variant lookup also rejects dynamic unsupported variants rather than silently rendering incomplete styling.

The generator checks unresolved `var(--name)` references in the compiled application and design-system stylesheets, allowing CSS declarations and explicitly declared React style inputs. Even references with fallback values must resolve under this prototype's policy. This is a name-resolution check, not proof of CSS cascade visibility, alias-cycle freedom, or semantic applicability.

Dynamic expressions and prop spreads are not fully evaluated by the lint rule. Slot expressions, fragments, optgroup descendants, re-exports, and arbitrary React trees are outside its static coverage. Accessibility text is guidance; these checks do not certify accessible names, keyboard behavior, contrast, or correct health interpretation. Card's free-form children are intentionally preserved.

## Try the example

Open `/design-system#card` and find **Card**. Use **Card State** to choose populated, loading, empty, or error. The single card composes Card and Input; loading uses a content-shaped skeleton with an assistive announcement and reduced-motion support. Error body text uses the shared danger token. These are manually controlled examples, not a simulated network request. No health account or live data is accessed.

## Evaluate before expanding

Use the same small UI task once with existing guidance and once with the generated reference. Record unsupported variants, invented visual values, correction rounds, and maintenance changes required. Expand only if the contracts reduce corrections without requiring duplicate edits. The included automated tests prove rejection behavior, not improvement in agent productivity.

Defer full schema conformance, an MCP server, token-source migration, generated TypeScript, and broader slot restrictions until that comparison justifies them.

## Dropdown extension

The Dropdown contract declares Default, Disabled, Loading, Empty, and Error states. JSX linting rejects unknown literal state values and runtime validation covers dynamic values. The demo enumerates the contract's states and opens on initial render and state changes via `defaultOpen`; product menus remain initially closed. Options can be selected (`active`) or disabled (`disabled`). Loading shows skeletons; empty and error messages can be supplied by the caller. Menu keyboard behavior and visual states are checked in the browser, not certified by the contract validator.
