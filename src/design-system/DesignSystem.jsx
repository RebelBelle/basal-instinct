import { Droplets } from 'lucide-react';
import DemoTabs from './DemoTabs.jsx';
import { demos } from './registry.js';
import './design-system.scss';

export default function DesignSystem() {
  const foundationDemos = demos.filter(
    (demo) => demo.section === 'foundations',
  );
  const componentDemos = demos.filter((demo) => demo.section === 'components');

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
              <div className="design-system-nav-group">
                <h2 class="eyebrow">
                  <a href="#foundations">Foundations</a>
                </h2>
                <ul>
                  {foundationDemos.map(({ id, name }) => (
                    <li key={id}>
                      <a href={`#${id}`}>{name}</a>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="design-system-nav-group">
                <h2 class="eyebrow">
                  <a href="#components">Components</a>
                </h2>
                <ul>
                  {componentDemos.map(({ id, name }) => (
                    <li key={id}>
                      <a href={`#${id}`}>{name}</a>
                    </li>
                  ))}
                </ul>
              </div>
            </nav>
          </aside>

          <div className="design-system-sections">
            <section
              className="card design-system-section"
              id="foundations"
              aria-labelledby="foundations-heading">
              <h2 id="foundations-heading">Foundations</h2>
              <div className="design-system-list">
                {foundationDemos.map(({ Demo, id, name }) => (
                  <article className="design-system-component" id={id} key={id}>
                    <h3>{name}</h3>
                    <div className="design-system-tabpanel">
                      <Demo />
                    </div>
                  </article>
                ))}
              </div>
            </section>

            <section
              className="card design-system-section"
              id="components"
              aria-labelledby="components-heading">
              <h2 id="components-heading">Components</h2>
              <div className="design-system-list">
                {componentDemos.map(
                  ({ Demo, id, name, description, source }) => (
                    <article
                      className="design-system-component"
                      id={id}
                      key={id}>
                      <h3>{name}</h3>
                      <h4>{description}</h4>
                      <DemoTabs
                        Demo={Demo}
                        id={id}
                        name={name}
                        source={source}
                      />
                    </article>
                  ),
                )}
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
