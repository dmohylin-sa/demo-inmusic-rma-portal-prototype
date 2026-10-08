import React from 'react';
import ReactDOM from 'react-dom/client';
import { HashRouter } from 'react-router-dom';
import { ConfigProvider, App as AntdApp } from 'antd';
import enGB from 'antd/locale/en_GB';
import 'antd/dist/reset.css';
import '@fontsource/raleway/latin-400.css';
import '@fontsource/raleway/latin-500.css';
import '@fontsource/raleway/latin-600.css';
import '@fontsource/raleway/latin-700.css';
import '@fontsource/raleway/latin-800.css';
import '@fontsource/raleway/latin-900.css';
import { antdTheme } from './theme.js';
import './styles.css';
import App from './App.jsx';
import { StoreProvider } from './store/StoreContext.jsx';
import { UiProvider } from './components/UiContext.jsx';
import { DemoLoginGate } from './demo-login/DemoLoginGate.jsx';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <DemoLoginGate>
      <ConfigProvider theme={antdTheme} locale={enGB}>
        <AntdApp>
          <StoreProvider>
            <UiProvider>
              <HashRouter>
                <App />
              </HashRouter>
            </UiProvider>
          </StoreProvider>
        </AntdApp>
      </ConfigProvider>
    </DemoLoginGate>
  </React.StrictMode>,
);
