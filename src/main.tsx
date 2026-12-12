import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import '@fontsource-variable/archivo';
import './index.css';
import App from './App';
import { loadCards } from './cards/data';

// Installs the service worker, which keeps the whole app (card data included) for offline
// use. New versions activate on the next app launch.
if (!import.meta.env.DEV) registerSW({ immediate: true });

// The card data is needed by the library and, later, by the tracker: start fetching it now.
void loadCards();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
