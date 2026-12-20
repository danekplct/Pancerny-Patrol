import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(<App />);

// Register only for production; development never caches source modules.
if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const build = document.querySelector<HTMLMetaElement>('meta[name="patrol-build"]')?.content;
    // A versioned URL also bypasses stale CDN copies of the previous worker.
    const url = build ? '/sw.js?v=' + encodeURIComponent(build) : '/sw.js';
    void navigator.serviceWorker.register(url, { updateViaCache: 'none' })
      .catch((error: unknown) => console.warn('PWA: service worker unavailable', error));
  });
}
