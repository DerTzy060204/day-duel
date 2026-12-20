import React from 'react';
import ReactDOM from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import App from './App';
import { useGameStore } from './store/useGameStore';
import { applyTheme } from './lib/theme';
import './index.css';

// Roll a stale persisted board over to today's UTC puzzle and theme the page before first paint.
useGameStore.getState().syncDay();
applyTheme(useGameStore.getState().settings);

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    {/* respects the OS "reduce motion" setting for every Framer Motion animation */}
    <MotionConfig reducedMotion="user">
      <App />
    </MotionConfig>
  </React.StrictMode>,
);
