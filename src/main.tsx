import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError(err) {
      console.warn('[PWA] Service worker registration skipped:', err);
    },
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <MotionConfig
      reducedMotion="user"
      transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.72 }}
    >
      <App />
    </MotionConfig>
  </ErrorBoundary>
);
