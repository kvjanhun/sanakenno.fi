import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App.js';
import { openStartGame } from './features/quick-game/start-game.js';
import { installChunkLoadErrorHandler } from './pwa.config.js';
import './styles/tokens.css';

installChunkLoadErrorHandler();
openStartGame();

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Root element #root not found');
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
