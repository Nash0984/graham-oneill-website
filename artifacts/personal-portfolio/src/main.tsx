import { useEffect } from 'react';
import { createRoot } from 'react-dom/client';

import App, { preloadRoute } from './App';
import { ErrorBoundary } from '@/components/error-boundary';

import './index.css';

const root = document.getElementById('root');
if (!root) throw new Error('The app root element is missing.');

function AppMountedMarker() {
  useEffect(() => {
    if (!root) return;
    root.dataset.appMounted = 'true';
    return () => { delete root.dataset.appMounted; };
  }, []);
  return null;
}

const app = (
  <ErrorBoundary>
    <>
      <App />
      <AppMountedMarker />
    </>
  </ErrorBoundary>
);

void (async () => {
  await preloadRoute(window.location.pathname);
  createRoot(root, {
    // Keeps caught errors off reportError(), which would raise the dev overlay.
    onCaughtError: (error, errorInfo) => {
      console.error(error, errorInfo.componentStack);
    },
  }).render(app);
})();
