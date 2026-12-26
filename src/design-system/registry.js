const demoModules = import.meta.glob('./components/*.demo.jsx', {
  eager: true,
});
const componentSources = import.meta.glob('../components/*.jsx', {
  eager: true,
  import: 'default',
  query: '?raw',
});

// Parts without a page of their own that are shown on another one
const SHOWN_ON = Object.freeze({
  CardEmptyState: 'Card',
  InfoTip: 'Tooltip',
  ThemeToggle: 'Switch',
});

// Parts a page passes in, so the component doesn't import them
const SLOTTED = Object.freeze({
  Topbar: ['AccountMenu'],
});

// Shared pieces that are CSS classes, so no import gives them away
const CLASS_PARTS = Object.freeze({
  Badge: /\bbadge badge-/,
  Switch: /\brange-switch\b/,
});

function nameFromPath(path) {
  return path.split('/').at(-1).replace('.demo.jsx', '');
}

const idFromName = (name) => name.toLowerCase().replace(/[^a-z0-9]+/g, '-');

// The demo pages a component is built from, read from its imports. Parts
// with no page are looked through to what they use.
function partsOf(file, pages, seen = new Set()) {
  const source = componentSources[`../components/${file}.jsx`] ?? '';
  const found = Object.entries(CLASS_PARTS)
    .filter(([, pattern]) => pattern.test(source))
    .map(([part]) => part);
  for (const [, child] of source.matchAll(
    /from '(?:\.|\.\.\/components)\/(\w+)\.jsx'/g,
  )) {
    if (seen.has(child)) continue;
    seen.add(child);
    const page = SHOWN_ON[child] ?? child;
    if (pages.has(page)) found.push(page);
    else found.push(...partsOf(child, pages, seen));
  }
  return found;
}

const pageFiles = new Set(Object.keys(demoModules).map(nameFromPath));

const entries = Object.entries(demoModules)
  .map(([path, module]) => {
    const file = nameFromPath(path);

    return {
      Demo: module.default,
      file,
      id: idFromName(file),
      name: module.name ?? file,
      description: module.description ?? '',
      section: module.section ?? 'components',
      usage: module.usage,
      accessibility: module.accessibility,
    };
  })
  .sort((first, second) => first.name.localeCompare(second.name));

export const demos = entries.map((demo) => ({
  ...demo,
  parts: entries.filter(
    (other) =>
      other !== demo &&
      [
        ...partsOf(demo.file, pageFiles),
        ...(SLOTTED[demo.file] ?? []),
      ].includes(other.file),
  ),
}));
