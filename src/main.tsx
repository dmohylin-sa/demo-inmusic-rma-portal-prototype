import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter } from 'react-router';
import 'antd/dist/reset.css';
import './design/base/styles.css';
import { design } from './design/design.config'; // loads the style CSS and the fonts
import { DesignProvider } from './design/base/components/DesignProvider';
import { DemoLoginGate } from './demo-login/DemoLoginGate';
import { StoreProvider } from './store/StoreContext';
import { UiProvider } from './store/UiContext';
import './app.css';
import App from './App';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <DemoLoginGate>
      <DesignProvider config={design}>
        <StoreProvider>
          <UiProvider>
            <HashRouter>
              <App />
            </HashRouter>
          </UiProvider>
        </StoreProvider>
      </DesignProvider>
    </DemoLoginGate>
  </StrictMode>,
);
