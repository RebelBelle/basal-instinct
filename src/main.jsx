import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import DesignSystem from './design-system/DesignSystem.jsx';
import './styles/styles.scss';

const pathname = window.location.pathname.replace(/\/$/, '');
const isDesignSystem = pathname === '/design-system';
const rootPage = isDesignSystem ? <DesignSystem /> : <App />;

// The dashboard always opens at the top. Restoring the previous scroll
// position on reload lands mid-page once readings finish loading.
if (!isDesignSystem && 'scrollRestoration' in window.history)
  window.history.scrollRestoration = 'manual';

createRoot(document.getElementById('root')).render(
  <StrictMode>{rootPage}</StrictMode>,
);
