import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import DesignSystem from './design-system/DesignSystem.jsx';
import MedicalDisclaimer from './MedicalDisclaimer.jsx';
import Settings from './Settings.jsx';
import { currentPath, ROUTES } from './lib/routes.js';
import './styles/styles.scss';

// Pages with their own path; every other path is the app.
const PAGES = Object.freeze({
  [ROUTES.designSystem]: DesignSystem,
  [ROUTES.medicalDisclaimer]: MedicalDisclaimer,
  [ROUTES.settings]: Settings,
});
const Page = PAGES[currentPath()] ?? App;
const rootPage = <Page />;

// The dashboard always opens at the top. Restoring the previous scroll
// position on reload lands mid-page once readings finish loading.
if (Page === App && 'scrollRestoration' in window.history)
  window.history.scrollRestoration = 'manual';

createRoot(document.getElementById('root')).render(
  <StrictMode>{rootPage}</StrictMode>,
);
