import {
  Droplets,
} from 'lucide-react'
import { demos } from './registry.js'
import './design-system.scss'

export default function DesignSystem() {
  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="/" aria-label="Go Home">
          <span className="icon-brand"><Droplets size={19} strokeWidth={2.2} /></span>
          <span className="name-brand">
            <span className="first-brand">basal</span><span className="last-brand">instinct</span>
          </span>
        </a>
      </header>

      <main className="main design-system">
        <header className="design-system-header">
          <p className="eyebrow">Basal Instinct</p>
          <h1>Design System</h1>
        </header>

        <div className="design-system-layout">
          <aside className="design-system-sidebar">
            <h2>Components</h2>
            <nav aria-label="Design System components">
              <ul>
                {demos.map(({ id, name }) => (
                  <li key={id}>
                    <a href={`#${id}`}>{name}</a>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>

          <section className="design-system-list" aria-label="Component demos">
            {demos.map(({ Demo, id, name }) => (
              <article className="design-system-component" id={id} key={id}>
                <h3>{name}</h3>
                <div className="design-system-preview">
                  <Demo />
                </div>
              </article>
            ))}
          </section>
        </div>
      </main>
    </div>
  )
}
