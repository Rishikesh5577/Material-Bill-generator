import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import { installButtonSounds } from './utils/sounds.js';

installButtonSounds();

// Prevent mouse-wheel scrolling from changing focused number inputs (e.g. Nag, Rate, Payment)
window.addEventListener(
  'wheel',
  (e) => {
    const active = document.activeElement;
    if (active instanceof HTMLInputElement && active.type === 'number') {
      active.blur();
    }
  },
  { passive: true, capture: true }
);

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
