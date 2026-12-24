import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import test from 'node:test';

const demos = new URL('../../src/design-system/components/', import.meta.url);
const src = new URL('../../src/', import.meta.url);

test('every component demo has a usage example whose imports exist', () => {
  for (const file of readdirSync(demos)) {
    const source = readFileSync(new URL(file, demos), 'utf8');
    if (source.includes("section = 'foundations'")) continue;

    const usage = source.match(/export const usage = `([^`]*)`/)?.[1];
    assert.ok(usage, `${file} has no usage example`);
    for (const [, path] of usage.matchAll(/from '(\.\/[^']+)'/g))
      assert.ok(existsSync(new URL(path, src)), `${file}: ${path} is missing`);
  }
});
