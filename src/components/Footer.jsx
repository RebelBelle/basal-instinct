import { ROUTES } from '../lib/routes.js';

const COPY = Object.freeze({
  notMedical: 'Not a medical device',
  disclaimer: 'Medical Disclaimer',
  tagline: 'Built with care, one glucose reading at a time',
});

// The one site footer: the medical-device notice with a link to the full
// disclaimer, and the tagline.
export default function Footer() {
  return (
    <footer>
      <p className="footer-disclaimer">
        {COPY.notMedical}
        <span aria-hidden="true"> · </span>
        <a className="footer-link" href={ROUTES.medicalDisclaimer}>
          {COPY.disclaimer}
        </a>
      </p>
      <p className="footer-tagline">{COPY.tagline}</p>
    </footer>
  );
}
