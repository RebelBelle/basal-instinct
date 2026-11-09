import { Droplets } from 'lucide-react';
import DemoTabs from './DemoTabs.jsx';
import { demos } from './registry.js';
import './design-system.scss';

const SECTIONS = Object.freeze([
  { id: 'foundations', label: 'Foundations', tabs: false },
  { id: 'components', label: 'Components', tabs: true },
  { id: 'site', label: 'Site Components', tabs: true },
]);

export default function DesignSystem() {
  const sections = SECTIONS.map((section) => ({
    ...section,
    demos: demos.filter((demo) => demo.section === section.id),
  })).filter((section) => section.demos.length > 0);

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Go Home">
          <span className="icon-brand">
            <Droplets size={19} strokeWidth={2.2} />
          </span>
          <span className="name-brand">
            <span className="first-brand">basal</span>
            <span className="last-brand">instinct</span>
          </span>
        </a>
      </header>

      <main className="main">
        <div className="design-system-layout">
          <aside className="design-system-sidebar">
            <nav aria-label="Design System Sections">
              {sections.map((section) => (
                <div className="design-system-nav-group" key={section.id}>
                  <h2 className="eyebrow">
                    <a href={`#${section.id}`}>{section.label}</a>
                  </h2>
                  <ul>
                    {section.demos.map(({ id, name }) => (
                      <li key={id}>
                        <a href={`#${id}`}>{name}</a>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </nav>
          </aside>

          <div className="design-system-sections">
            {sections.map((section) => (
              <section
                className="card design-system-section"
                id={section.id}
                key={section.id}
                aria-labelledby={`${section.id}-heading`}>
                <h2 id={`${section.id}-heading`}>{section.label}</h2>
                <div className="design-system-list">
                  {section.demos.map(
                    ({ Demo, id, name, description, source }) => (
                      <article
                        className="design-system-component"
                        id={id}
                        key={id}>
                        <h3>{name}</h3>
                        {section.tabs ? (
                          <>
                            <h4>{description}</h4>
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
