import { Fragment, useEffect, useRef, useSyncExternalStore } from 'react';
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

  // Anything but a demo's link falls back to the first demo
  const selected =
    demos.find((demo) => demo.id === hash) ?? sections[0].demos[0];
  const { Demo, id, name, description, usage, accessibility, parts } = selected;
  const { tabs } = SECTIONS.find((section) => section.id === selected.section);
  const navRef = useRef(null);

  // Keep the current link visible in the phone row and the scrolling sidebar
  useEffect(() => {
    const nav = navRef.current;
    const link = nav.querySelector('[aria-current]');
    if (!link) return;
    nav.scrollLeft = link.offsetLeft - (nav.clientWidth - link.offsetWidth) / 2;
    const sidebar = nav.parentElement;
    if (sidebar.scrollHeight > sidebar.clientHeight)
      link.scrollIntoView({ block: 'nearest' });
  }, [id]);

  return (
    <div className="app-shell">
      <Topbar />

      <main className="main">
        <div className="design-system-layout">
          <aside className="design-system-sidebar">
            <nav aria-label="Design System Sections" ref={navRef}>
              {sections.map((section) => (
                <div className="design-system-nav-group" key={section.id}>
                  <h2 className="eyebrow">{section.label}</h2>
                  <ul>
                    {section.demos.map((demo) => (
                      <li key={demo.id}>
                        <a
                          href={`#${demo.id}`}
                          aria-current={demo.id === id ? 'page' : undefined}>
                          {demo.name}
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

          <article className="design-system-component" id={id} key={id}>
            <h2>{name}</h2>
            <p className="lead">{description}</p>
            {parts.length > 0 && (
              <p className="design-system-parts">
                Built with{' '}
                {parts.map((part, index) => (
                  <Fragment key={part.id}>
                    {index > 0 && ', '}
                    <a href={`#${part.id}`}>{part.name}</a>
                  </Fragment>
                ))}
              </p>
            )}
            <hr />
            <div
              aria-label={`${name} Example`}
              className="design-system-body"
              role="region"
              tabIndex={0}>
              {tabs ? (
                <DemoTabs Demo={Demo} id={id} name={name} usage={usage} />
              ) : (
                <Demo />
              )}
              {accessibility && (
                <p className="design-system-note" role="note">
                  <Icon aria-hidden="true" name="Info" size={16} />
                  <span>
                    <strong>Accessibility:</strong> {accessibility}
                  </span>
                </p>
              )}
            </div>
          </article>
        </div>
      </main>
    </div>
  );
}
