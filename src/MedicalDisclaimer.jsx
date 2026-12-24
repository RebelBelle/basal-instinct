import { useEffect } from 'react';
import Footer from './components/Footer.jsx';
import PageAccountMenu from './components/PageAccountMenu.jsx';
import Topbar from './components/Topbar.jsx';
import { formatCalendarDate } from './lib/dateFormatters.js';

// Decorative, so it has no alt text.
const IMAGE = Object.freeze({
  src: '/assets/xtina-puppy-cuddle.webp',
  width: 813,
  height: 743,
});

// Change `updated` whenever the wording changes.
const COPY = Object.freeze({
  title: 'Medical Disclaimer',
  pageTitle: 'Medical Disclaimer · Basal Instinct',
  updated: new Date(2026, 10, 22),
  updatedLabel: (date) => `Last updated ${date}`,
  intro:
    'Basal Instinct is not a medical device. It doesn’t diagnose, treat, cure, or prevent any condition. It shows glucose and pump data you already have, so you can look back and spot patterns.',
  sections: Object.freeze([
    {
      heading: 'Not for Treatment Decisions',
      body: 'Never use Basal Instinct to decide on insulin doses, pump settings, or other treatment. Rely on your CGM, meter, pump, and their apps, authorized by your health regulator such as Health Canada or the FDA, and keep their alerts on. Basal Instinct has no alerts and won’t warn you about a low or high.',
    },
    {
      heading: 'Ask Your Care Team',
      body: 'Questions about your glucose or settings belong with your doctor or diabetes care team. Patterns and insights in Basal Instinct are observations to bring to them, not advice.',
    },
    {
      heading: 'Data Can Be Late or Wrong',
      body: 'Readings come through Dexcom Share, an unofficial connection, and pump data through your own Nightscout site. Either can be delayed, missing, or incorrect. Patterns are worked out automatically and can be wrong, even when the data is right.',
    },
    {
      heading: 'An Independent App',
      body: 'Basal Instinct isn’t affiliated with or endorsed by Dexcom, Tandem Diabetes Care, or the Nightscout project. Product names, such as Dexcom, Tandem, Control-IQ, and Nightscout, belong to their owners.',
    },
    {
      heading: 'In an Emergency',
      body: 'Contact emergency services right away.',
    },
  ]),
  warranty:
    'Basal Instinct is provided as is, without warranty. Use it at your own risk.',
});

export default function MedicalDisclaimer() {
  useEffect(() => {
    document.title = COPY.pageTitle;
  }, []);

  return (
    <div className="app-shell">
      <Topbar>
        <PageAccountMenu />
      </Topbar>

      <main className="main disclaimer-page">
        <div className="disclaimer-content">
          <h1>{COPY.title}</h1>
          <p className="disclaimer-updated">
            {COPY.updatedLabel(formatCalendarDate(COPY.updated))}
          </p>
          <p>{COPY.intro}</p>
          {COPY.sections.map((section) => (
            <section className="disclaimer-section" key={section.heading}>
              <h2>{section.heading}</h2>
              <p>{section.body}</p>
            </section>
          ))}
          <p>{COPY.warranty}</p>
        </div>
        <img
          className="disclaimer-image"
          src={IMAGE.src}
          width={IMAGE.width}
          height={IMAGE.height}
          alt=""
        />
      </main>

      <Footer />
    </div>
  );
}
