import { useRef, useState } from 'react';

const TABS = Object.freeze([
  { id: 'preview', label: 'Preview' },
  { id: 'code', label: 'Code' },
]);

function exampleSource(source) {
  return source
    .replace(/^export const (description|name|section) =[\s\S]*?;\n/gm, '')
    .trim();
}

export default function DemoTabs({ Demo, id, name, source }) {
  const [activeTab, setActiveTab] = useState('preview');
  const tabRefs = useRef({});

  function handleKeyDown(event, currentTab) {
    const currentIndex = TABS.findIndex((tab) => tab.id === currentTab);
    let nextIndex;

    if (event.key === 'ArrowRight')
      nextIndex = (currentIndex + 1) % TABS.length;
    if (event.key === 'ArrowLeft')
      nextIndex = (currentIndex - 1 + TABS.length) % TABS.length;
    if (event.key === 'Home') nextIndex = 0;
    if (event.key === 'End') nextIndex = TABS.length - 1;
    if (nextIndex === undefined) return;

    event.preventDefault();
    const nextTab = TABS[nextIndex].id;
    setActiveTab(nextTab);
    tabRefs.current[nextTab]?.focus();
  }

  return (
    <div className="design-system-demo-tabs">
      <div
        className="range-switch design-system-tablist"
        role="tablist"
        aria-label={`${name} Demo View`}>
        {TABS.map((tab) => {
          const isActive = activeTab === tab.id;

          return (
            <button
              aria-controls={`${id}-${tab.id}-panel`}
              aria-selected={isActive}
              className={isActive ? 'active' : undefined}
              data-tab={tab.id}
              id={`${id}-${tab.id}-tab`}
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              onKeyDown={(event) => handleKeyDown(event, tab.id)}
              ref={(element) => {
                tabRefs.current[tab.id] = element;
              }}
              role="tab"
              tabIndex={isActive ? 0 : -1}
              type="button">
              {tab.label}
            </button>
          );
        })}
      </div>

      <div className="design-system-stage">
        <div
          aria-labelledby={`${id}-preview-tab`}
          className="design-system-tabpanel"
          data-active={activeTab === 'preview'}
          id={`${id}-preview-panel`}
          inert={activeTab !== 'preview'}
          role="tabpanel">
          <Demo />
        </div>

        <div
          aria-labelledby={`${id}-code-tab`}
          className="design-system-tabpanel design-system-code"
          data-active={activeTab === 'code'}
          id={`${id}-code-panel`}
          inert={activeTab !== 'code'}
          role="tabpanel">
          <pre tabIndex={0}>
            <code>{exampleSource(source)}</code>
          </pre>
        </div>
      </div>
    </div>
  );
}
