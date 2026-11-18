import { contracts } from '../../src/design-system/contracts/components.js';

const unknown = Symbol('dynamic');
function literal(attribute) {
  if (!attribute) return undefined;
  if (!attribute.value) return true;
  const value =
    attribute.value.type === 'JSXExpressionContainer'
      ? attribute.value.expression
      : attribute.value;
  return value.type === 'Literal' ? value.value : unknown;
}

export const contractRule = {
  meta: { type: 'problem', schema: [], messages: { invalid: '{{detail}}' } },
  create(context) {
    const imports = new Map();
    return {
      ImportDeclaration(node) {
        const match = node.source.value.match(
          /(?:^|\/)components\/(Button|Card|Dialog|Input|Dropdown)\.jsx$/,
        );
        if (!match) return;
        for (const specifier of node.specifiers) {
          if (specifier.type === 'ImportDefaultSpecifier')
            imports.set(specifier.local.name, match[1]);
        }
      },
      JSXOpeningElement(node) {
        if (node.name.type !== 'JSXIdentifier') return;
        const component = imports.get(node.name.name);
        if (!component) return;
        // Resolve the binding so a locally shadowed name isn't mistaken for an import.
        let scope = context.sourceCode.getScope(node);
        while (scope && !scope.set.has(node.name.name)) scope = scope.upper;
        if (scope?.set.get(node.name.name)?.defs[0]?.type !== 'ImportBinding')
          return;
        const contract = contracts[component];
        const attrs = Object.fromEntries(
          node.attributes
            .filter((a) => a.type === 'JSXAttribute')
            .map((a) => [a.name.name, a]),
        );
        const spread = node.attributes.some(
          (a) => a.type === 'JSXSpreadAttribute',
        );
        const variant = literal(attrs.variant);
        const report = (detail) =>
          context.report({ node, messageId: 'invalid', data: { detail } });
        if (
          contract.variants &&
          variant !== unknown &&
          variant != null &&
          !Object.hasOwn(contract.variants, variant)
        ) {
          report(
            `${component}: variant must be ${Object.keys(contract.variants).join(', ')}.`,
          );
        }
        if (contract.sizes) {
          const size = literal(attrs.size);
          if (
            size !== undefined &&
            size !== unknown &&
            !Object.hasOwn(contract.sizes, size)
          ) {
            report(
              `${component}: size must be ${Object.keys(contract.sizes).join(', ')}.`,
            );
          }
        }
        if (contract.states) {
          const state = literal(attrs.state);
          if (
            state !== undefined &&
            state !== unknown &&
            !Object.hasOwn(contract.states, state)
          ) {
            report(
              `${component}: state must be ${Object.keys(contract.states).join(', ')}.`,
            );
          }
        }
        if (component !== 'Input') return;
        const label = literal(attrs.label);
        if (
          (!attrs.label && !spread) ||
          (attrs.label &&
            label !== unknown &&
            (typeof label !== 'string' || !label.trim()))
        ) {
          report('Input: provide a nonempty visible label.');
        }
        const slot = contract.slots.children;
        const children = node.parent.children
          .filter((child) => child.type !== 'JSXText' || child.value.trim())
          .filter(
            (child) =>
              child.type !== 'JSXExpressionContainer' ||
              child.expression.type !== 'JSXEmptyExpression',
          );
        const selected = variant ?? contract.defaultVariant;
        if (variant === unknown || spread) return;
        if (
          (children.length || attrs.children) &&
          selected !== slot.when.variant
        ) {
          report('Input: only the select variant accepts children.');
        }
        if (selected === slot.when.variant) {
          for (const child of children) {
            if (
              child.type === 'JSXElement' &&
              !slot.accepts.includes(child.openingElement.name.name)
            ) {
              report(
                `Input: direct select children must be ${slot.accepts.join(' or ')}.`,
              );
            }
          }
        }
      },
    };
  },
};
export default { rules: { contracts: contractRule } };
