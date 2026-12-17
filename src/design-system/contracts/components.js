// Local AINDF-inspired subset; not an upstream conformance declaration.
export const contracts = {
  Button: {
    layer: 'elements',
    role: 'interactive',
    renderTarget: 'inline',
    description:
      'Triggers an action. Supply visible text or an accessible name.',
    variants: {
      primary: 'button-primary',
      secondary: 'button-secondary',
      text: 'button-text',
      ghost: 'button-ghost',
    },
    optionalVariant: true,
    // Omit size for the default control height
    sizes: { sm: 'button-sm' },
    accessibility:
      'Use an explicit button type; icon-only actions require an accessible name. The sm size keeps the minimum tap target height.',
  },
  Card: {
    layer: 'blocks',
    role: 'layout',
    renderTarget: 'inline',
    description: 'Groups related content on the shared raised surface.',
    slots: {
      children: { accepts: 'React content', required: false },
      header: {
        accepts:
          'Optional Card.Header with title, icon, id, level and end content as children',
      },
    },
    accessibility:
      'Choose the semantic element with as; label regions when appropriate. Card.Header renders a heading at the given level (h2 by default) and hides its icon from screen readers; point aria-labelledby at its id.',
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
          'Actions with id, label, optional icon, active, disabled, and onClick; content rows ({ type: "content", id, label, content, optional action }) for static content with an optional icon action; and separators ({ type: "separator", id })',
      },
    },
    accessibility:
      'Provide visible trigger text or triggerLabel. Disabled closes the menu and disables the trigger. Disabled options cannot activate. Active options use radio semantics; actions use menuitem. Arrow keys navigate enabled items; Escape returns focus to the trigger. Loading, empty, and error content is announced.',
  },
  Dialog: {
    layer: 'blocks',
    role: 'interactive',
    renderTarget: 'overlay',
    description:
      'A modal dialog on the native dialog element. The confirm variant asks a yes/no question and answers it with equal-width No and Yes buttons.',
    variants: { confirm: 'dialog-confirm' },
    defaultVariant: 'confirm',
    slots: {
      title: { accepts: 'The question being asked', required: true },
      children: { accepts: 'React content explaining the consequences' },
    },
    accessibility:
      'Phrase the title as the question so No and Yes answer it; override cancelLabel or confirmLabel only when a yes/no answer would be unclear. Focus starts on No, Escape cancels, and focus returns to the opener. Confirmation errors are announced.',
  },
  Input: {
    layer: 'blocks',
    role: 'form',
    renderTarget: 'inline',
    description:
      'A visible label paired with a text, password, secret, URL, or select control.',
    variants: {
      text: 'text',
      password: 'password',
      // Masked like a password, but a text field, so browsers never save or
      // fill it as a login. For API tokens that aren't sign-in passwords.
      secret: 'secret',
      url: 'url',
      select: 'select',
    },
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
      tip: {
        accepts: 'short help text shown in an info tooltip beside the label',
      },
      icon: {
        accepts: 'an icon name shown inside the field, before the text',
        when: { variant: ['text', 'password', 'secret', 'url'] },
      },
    },
    accessibility:
      'Provide a nonempty visible label. Only select accepts children. Pass error or hint for the persistent supporting-text slot; error takes precedence and sets aria-invalid. Supporting text is linked with aria-describedby, preserving caller descriptions. Use tip for optional how-to help that would clutter the form; it is also linked with aria-describedby. The field icon is decorative and hidden from screen readers. Password and secret variants add a toggle button whose label follows its state (Show Password, Hide Password).',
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

export function sizeValue(component, size) {
  if (size === undefined) return undefined;
  const { sizes = {} } = contracts[component];
  if (!Object.hasOwn(sizes, size)) {
    throw new Error(`${component}: unsupported size ${String(size)}`);
  }
  return sizes[size];
}

export function dropdownState(state = contracts.Dropdown.defaultState) {
  if (!Object.hasOwn(contracts.Dropdown.states, state)) {
    throw new Error(`Dropdown: unsupported state ${String(state)}`);
  }
  return state;
}
