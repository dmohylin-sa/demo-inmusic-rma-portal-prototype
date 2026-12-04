import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router';
import { ConfigProvider } from 'antd';
import enGB from 'antd/locale/en_GB';
// Order matters: antd reset, then the design base, then the style (loaded by design.config),
// then the app's own page CSS.
import 'antd/dist/reset.css';
import './design/base/styles.css';
import { design } from './design/design.config';
import { DesignProvider } from './design/base/components/DesignProvider';
import './styles.css';
import App from './App.jsx';
import { StoreProvider } from './store/StoreContext.jsx';
import { UiProvider } from './components/UiContext.jsx';
import { DemoLoginGate } from './demo-login/DemoLoginGate.jsx';

// The DesignProvider sits outside the demo gate, so the fonts and --ds-* variables
// are already set on the gate's sign-in screen.
ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <ConfigProvider locale={enGB}>
      <DesignProvider config={design}>
        <DemoLoginGate>
          <StoreProvider>
            <UiProvider>
              <HashRouter>
                <App />
              </HashRouter>
            </UiProvider>
          </StoreProvider>
        </DemoLoginGate>
      </DesignProvider>
    </ConfigProvider>
  </React.StrictMode>,
);
