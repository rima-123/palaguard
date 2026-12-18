import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { HashRouter, Route, Routes } from 'react-router-dom';
import './index.css';
import { AppProvider } from './lib/app-context';
import { Layout, NotFound } from './components/Layout';
import { Landing } from './pages/Landing';
import { Check } from './pages/Check';
import { Dashboard } from './pages/Dashboard';
import { FieldDetail } from './pages/FieldDetail';
import { HowItWorks } from './pages/HowItWorks';

// HashRouter keeps deep links working on any static host (S3, Amplify) with no rewrite rules.
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppProvider>
      <HashRouter>
        <Routes>
          <Route element={<Layout />}>
            <Route index element={<Landing />} />
            <Route path="check" element={<Check />} />
            <Route path="dashboard" element={<Dashboard />} />
            <Route path="fields/:id" element={<FieldDetail />} />
            <Route path="how" element={<HowItWorks />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </HashRouter>
    </AppProvider>
  </StrictMode>,
);
