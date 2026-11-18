import assert from 'node:assert/strict';
import test from 'node:test';
import { Linter } from 'eslint';
import plugin from './eslint-plugin.js';
import { missingReferences, tokenNames } from './tokens.js';
import {
  dropdownState,
  sizeValue,
  variantValue,
} from '../../src/design-system/contracts/components.js';

const linter = new Linter();
function messages(
  markup,
  imports = "import Button from './components/Button.jsx'; import Input from './components/Input.jsx';",
) {
  return linter.verify(`${imports}\nconst example = ${markup}`, [
    {
      languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } },
      plugins: { ds: plugin },
      rules: { 'ds/contracts': 'error' },
    },
  ]);
}

test('existing supported variants and select slots are accepted', () => {
  for (const markup of [
    '<Button />',
    '<Button variant="primary" />',
    '<Button variant="secondary" />',
    '<Input label="Name" />',
    '<Input label="Secret" variant="password" />',
    '<Input label="Range" variant="select"><option>Today</option></Input>',
  ]) {
    assert.deepEqual(messages(markup), []);
  }
});
test('invalid literal variants are caught, including aliases and expressions', () => {
  for (const markup of [
    '<Button variant="invented" />',
    '<Input label="Name" variant={"invented"} />',
  ]) {
    assert.match(messages(markup)[0].message, /variant must be/);
  }
  assert.match(
    messages(
      '<Action variant="invented" />',
      "import Action from './components/Button.jsx';",
    )[0].message,
    /variant must be/,
  );
});
test('input label and direct child contracts reject invalid examples', () => {
  assert.match(messages('<Input />')[0].message, /nonempty visible label/);
  assert.match(
    messages('<Input label=" " />')[0].message,
    /nonempty visible label/,
  );
  assert.match(
    messages('<Input label="Name"><option>Wrong slot</option></Input>')[0]
      .message,
    /only the select/,
  );
  assert.match(
    messages('<Input label="Name" children="Wrong slot" />')[0].message,
    /only the select/,
  );
  assert.match(
    messages('<Input label="Range" variant="select"><div /></Input>')[0]
      .message,
    /direct select children/,
  );
});
test('unrelated components and dynamic props are not guessed by the static rule', () => {
  assert.deepEqual(
    messages(
      '<Button variant="other" />',
      "import Button from './other/Button.jsx';",
    ),
    [],
  );
  assert.deepEqual(messages('<Input {...props} />'), []);
  assert.deepEqual(messages('<Button variant={selected} />'), []);
});
test('runtime variant lookup rejects dynamic invalid values and preserves defaults', () => {
  assert.equal(variantValue('Button'), undefined);
  assert.equal(variantValue('Input'), 'text');
  assert.equal(variantValue('Button', 'primary'), 'button-primary');
  for (const name of ['Button', 'Input']) {
    assert.throws(() => variantValue(name, 'invented'), /unsupported variant/);
    assert.throws(() => variantValue(name, 'toString'), /unsupported variant/);
  }
});
test('Button sizes are validated in JSX and at runtime', () => {
  assert.deepEqual(messages('<Button size="sm" />'), []);
  assert.match(messages('<Button size="xl" />')[0].message, /size must be sm/);
  assert.equal(sizeValue('Button'), undefined);
  assert.equal(sizeValue('Button', 'sm'), 'button-sm');
  assert.throws(() => sizeValue('Button', 'toString'), /unsupported size/);
});
test('token extraction catches unresolved references including nested fallbacks', () => {
  const css = ':root { --primary: var(--violet); --violet: red; }';
  assert.deepEqual(tokenNames(css), ['--primary', '--violet']);
  assert.deepEqual(missingReferences(css), []);
  assert.deepEqual(
    missingReferences(
      `${css} .a { color: var(--missing, var(--also-missing)); }`,
    ),
    ['--also-missing', '--missing'],
  );
});

test('Dropdown states are validated in JSX and at runtime', () => {
  const imports = "import Dropdown from './components/Dropdown.jsx';";
  for (const state of ['default', 'disabled', 'loading', 'empty', 'error']) {
    assert.deepEqual(messages(`<Dropdown state="${state}" />`, imports), []);
    assert.equal(dropdownState(state), state);
  }
  assert.match(
    messages('<Dropdown state="invented" />', imports)[0].message,
    /state must be/,
  );
  assert.equal(dropdownState(), 'default');
  assert.throws(() => dropdownState('invented'), /unsupported state/);
});
