const familyFirstClassPattern =
  /^(?:recharts-[A-Za-z0-9_-]+|(?:icon|arrow)-[a-z0-9]+(?:-[a-z0-9]+)*|(?!.*(?:^|-)(?:icon|arrow)(?:-|$))[a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/;

export default {
  extends: ['stylelint-config-standard-scss'],
  ignoreFiles: ['dist/**', 'node_modules/**', 'src/styles/styles.css'],
  plugins: ['stylelint-declaration-strict-value', 'stylelint-order'],
  rules: {
    'declaration-block-single-line-max-declarations': 1,
    // A bare hue in oklch() is already degrees; the shorter form reads easier.
    'hue-degree-notation': 'number',
    'max-nesting-depth': 3,
    'selector-class-pattern': [
      familyFirstClassPattern,
      {
        message:
          'Use kebab-case and family-first icon-* or arrow-* class names.',
      },
    ],
    'scale-unlimited/declaration-strict-value': [
      [
        'font-size',
        'padding',
        'padding-top',
        'padding-right',
        'padding-bottom',
        'padding-left',
      ],
      {
        expandShorthand: true,
        ignoreFunctions: true,
        ignoreValues: [0],
        ignoreVariables: true,
        message:
          'Use a shared font-size or spacing token; only zero resets may be literal.',
      },
    ],
  },
  overrides: [
    {
      files: ['src/styles/styles.scss'],
      rules: {
        'order/properties-alphabetical-order': true,
      },
    },
  ],
};
