import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import { lazy, Suspense } from 'react';
const App = lazy(() => window.location.pathname === '/erp' || window.location.pathname.startsWith('/erp/')
  ? import('./erp/IntegratedApp')
  : import('./App.tsx'));
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Suspense fallback={<p role="status">Loading Navapack...</p>}><App /></Suspense>
  </StrictMode>,
);
