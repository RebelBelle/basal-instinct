// Accept compiled CSS so comments and SCSS syntax cannot masquerade as tokens.
export function tokenNames(css) {
  return [
    ...new Set([...css.matchAll(/(--[\w-]+)\s*:/g)].map((match) => match[1])),
  ].sort();
}

export function missingReferences(css, names = tokenNames(css)) {
  const known = new Set(names);
  return [
    ...new Set(
      [...css.matchAll(/var\(\s*(--[\w-]+)/g)].map((match) => match[1]),
    ),
  ]
    .filter((name) => !known.has(name))
    .sort();
}
