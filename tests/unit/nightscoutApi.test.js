import assert from 'node:assert/strict';
import test from 'node:test';
import nightscoutApiPlugin from '../../server/nightscoutApiPlugin.js';

test('passes on a path that URL cannot parse', async () => {
  let middleware;
  nightscoutApiPlugin({}).configureServer({
    middlewares: { use: (handler) => (middleware = handler) },
  });
  let passed = false;
  await middleware({ url: '//[' }, {}, () => (passed = true));
  assert.ok(passed);
});
