const familyFirstClassPattern = /^(?:(?:icon|arrow)-[a-z0-9]+(?:-[a-z0-9]+)*|(?!.*(?:^|-)(?:icon|arrow)(?:-|$))[a-z][a-z0-9]*(?:-[a-z0-9]+)*)$/

export default {
  extends: ['stylelint-config-standard-scss'],
  ignoreFiles: ['dist/**', 'node_modules/**', 'src/styles/styles.css'],
  plugins: ['stylelint-declaration-strict-value'],
  rules: {
    'alpha-value-notation': null,
    'at-rule-empty-line-before': null,
    'comment-empty-line-before': null,
    'custom-property-empty-line-before': null,
    'declaration-block-single-line-max-declarations': null,
    'hue-degree-notation': null,
    'media-feature-range-notation': null,
    'property-no-deprecated': null,
    'selector-class-pattern': [
      familyFirstClassPattern,
      {
        message: 'Use kebab-case and family-first icon-* or arrow-* class names.',
      },
    ],
    'scale-unlimited/declaration-strict-value': [
      ['font-size', 'padding', 'padding-top', 'padding-right', 'padding-bottom', 'padding-left'],
      {
        expandShorthand: true,
        ignoreFunctions: true,
        ignoreValues: [0],
        ignoreVariables: true,
        message: 'Use a shared font-size or padding token; only zero resets may be literal.',
      },
    ],
    'value-keyword-case': null,
  },
}
