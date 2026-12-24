import { useEffect, useRef, useSyncExternalStore } from 'react';
import Icon from '../components/Icon.jsx';
import Topbar from '../components/Topbar.jsx';
import DemoTabs from './DemoTabs.jsx';
import { demos } from './registry.js';
import './design-system.scss';

const SECTIONS = Object.freeze([
  { id: 'foundations', label: 'Foundations', tabs: false },
  { id: 'components', label: 'Components', tabs: true },
  { id: 'site', label: 'Site Components', tabs: true },
]);

// The URL hash picks what's shown, so links, reloads and Back all work.
function subscribeToHash(onChange) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

const readHash = () => decodeURIComponent(window.location.hash.slice(1));

export default function DesignSystem() {
  const sections = SECTIONS.map((section) => ({
    ...section,
    demos: demos.filter((demo) => demo.section === section.id),
  })).filter((section) => section.demos.length > 0);
  const hash = useSyncExternalStore(subscribeToHash, readHash);

  // A component link shows that one demo; a group link shows the whole group.
  // Anything else falls back to the first demo.
  const selectedSection = sections.find((section) => section.id === hash);
  const selectedDemoId =
    selectedSection || demos.some((demo) => demo.id === hash)
      ? hash
      : sections[0].demos[0].id;
  const visibleSections = selectedSection
    ? [selectedSection]
    : sections
        .map((section) => ({
          ...section,
          demos: section.demos.filter((demo) => demo.id === selectedDemoId),
        }))
        .filter((section) => section.demos.length > 0);
  const current = (id) => (id === selectedDemoId ? 'page' : undefined);
  // A single demo is its own page title; a group keeps its heading above them
  const Title = selectedSection ? 'h3' : 'h2';
  const navRef = useRef(null);

  // Keep the current link visible in the phone row, without scrolling the page
  useEffect(() => {
    const nav = navRef.current;
    const link = nav.querySelector('[aria-current]');
    if (link)
      nav.scrollLeft =
        link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
  }, [selectedDemoId]);

  return (
    <div className="app-shell">
      <Topbar />

      <main className="main">
        <div className="design-system-layout">
          <aside className="design-system-sidebar">
            <nav aria-label="Design System Sections" ref={navRef}>
              {sections.map((section) => (
                <div className="design-system-nav-group" key={section.id}>
                  <h2 className="eyebrow">
                    <a
                      href={`#${section.id}`}
                      aria-current={current(section.id)}>
                      {section.label}
                    </a>
                  </h2>
                  <ul>
                    {section.demos.map(({ id, name }) => (
                      <li key={id}>
                        <a href={`#${id}`} aria-current={current(id)}>
                          {name}
                          <Icon
                            aria-hidden="true"
                            name="ArrowRight"
                            size={14}
                          />
                        </a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <div className="design-system-sections">
            {visibleSections.map((section) => (
              <section
                className="card design-system-section"
                id={section.id}
                key={section.id}
                aria-label={section.label}>
                {selectedSection && <h2>{section.label}</h2>}
                <div className="design-system-list">
                  {section.demos.map(
                    ({ Demo, id, name, description, source }) => (
                      <article
                        className="design-system-component"
                        id={id}
                        key={id}>
                        <Title>{name}</Title>
                        {section.tabs ? (
                          <>
                            <p className="design-system-description">
                              {description}
                            </p>
                            <DemoTabs
                              Demo={Demo}
                              id={id}
                              name={name}
                              source={source}
                            />
                          </>
                        ) : (
                          <div className="design-system-tabpanel">
                            <Demo />
                          </div>
                        )}
                      </article>
                    ),
                  )}
                </div>
              </section>
            ))}
          </div>
        </div>
      </main>
    </div>
  );
}
