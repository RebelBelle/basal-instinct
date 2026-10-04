// Local AINDF-inspired subset; not an upstream conformance declaration.
export const contracts = {
  Button: {
    layer: 'elements',
    role: 'interactive',
    renderTarget: 'inline',
    description:
      'Triggers an action. Supply visible text or an accessible name.',
    variants: { primary: 'button-primary', secondary: 'button-secondary' },
    optionalVariant: true,
    accessibility:
      'Use an explicit button type; icon-only actions require an accessible name.',
  },
  Card: {
    layer: 'blocks',
    role: 'layout',
    renderTarget: 'inline',
    description: 'Groups related content on the shared raised surface.',
    slots: { children: { accepts: 'React content', required: false } },
    accessibility:
      'Choose the semantic element with as; label regions when appropriate.',
  },
  Dropdown: {
    layer: 'blocks',
    role: 'interactive',
    renderTarget: 'inline',
    description:
      'An action or selection menu with explicit availability and content states.',
    states: {
      default: 'Default',
      disabled: 'Disabled',
      loading: 'Loading',
      empty: 'Empty',
      error: 'Error',
    },
    defaultState: 'default',
    defaultOpen: false,
    slots: {
      options: {
        accepts:
          'Options with id, label, optional icon, active, disabled, and onClick',
      },
    },
    accessibility:
      'Provide visible trigger text or triggerLabel. Disabled closes the menu and disables the trigger. Disabled options cannot activate. Active options use radio semantics; actions use menuitem. Arrow keys navigate enabled items; Escape returns focus to the trigger. Loading, empty, and error content is announced.',
  },
  Input: {
    layer: 'blocks',
    role: 'form',
    renderTarget: 'inline',
    description:
      'A visible label paired with a text, password, or select control.',
    variants: { text: 'text', password: 'password', select: 'select' },
    defaultVariant: 'text',
    slots: {
      children: {
        when: { variant: 'select' },
        accepts: ['option', 'optgroup'],
      },
      supportingText: {
        accepts: 'error or hint text',
        alwaysRendered: true,
        priority: ['error', 'hint'],
      },
    },
    accessibility:
      'Provide a nonempty visible label. Only select accepts children. Pass error or hint for the persistent supporting-text slot; error takes precedence and sets aria-invalid. Supporting text is linked with aria-describedby, preserving caller descriptions.',
  },
};

export function variantValue(component, variant) {
  const contract = contracts[component];
  const selected = variant ?? contract.defaultVariant;
  if (selected === undefined && contract.optionalVariant) return undefined;
  if (!Object.hasOwn(contract.variants, selected)) {
    throw new Error(`${component}: unsupported variant ${String(selected)}`);
  }
  return contract.variants[selected];
}

export function dropdownState(state = contracts.Dropdown.defaultState) {
  if (!Object.hasOwn(contracts.Dropdown.states, state)) {
    throw new Error(`Dropdown: unsupported state ${String(state)}`);
  }
  return state;
}
