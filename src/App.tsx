import '@/lib/sentry';
import { lazy, Suspense } from 'react';
import { HashRouter, Routes, Route } from 'react-router-dom';
import { ActionsProvider } from '@/context/ActionsContext';
import { ErrorBoundary } from '@/components/ErrorBoundary';
import { ErrorBusProvider } from '@/components/ErrorBus';
import { Layout } from '@/components/Layout';
import DashboardOverview from '@/pages/DashboardOverview';
import AdminPage from '@/pages/AdminPage';
import WartungsfirmenPage from '@/pages/WartungsfirmenPage';
import WartungsfirmenDetailPage from '@/pages/WartungsfirmenDetailPage';
import MedizingeraetePage from '@/pages/MedizingeraetePage';
import MedizingeraeteDetailPage from '@/pages/MedizingeraeteDetailPage';
import PublicFormWartungsfirmen from '@/pages/public/PublicForm_Wartungsfirmen';
import PublicFormMedizingeraete from '@/pages/public/PublicForm_Medizingeraete';
// <public:imports>
// </public:imports>
// <custom:imports>
// </custom:imports>

export default function App() {
  return (
    <ErrorBoundary>
      <ErrorBusProvider>
        <HashRouter>
          <ActionsProvider>
            <Routes>
              <Route path="public/6a4f453ec3c6faeef8dda3b9" element={<PublicFormWartungsfirmen />} />
              <Route path="public/6a4f45402006185f4470e89c" element={<PublicFormMedizingeraete />} />
              {/* <public:routes> */}
              {/* </public:routes> */}
              <Route element={<Layout />}>
                <Route index element={<DashboardOverview />} />
                <Route path="wartungsfirmen" element={<WartungsfirmenPage />} />
                <Route path="wartungsfirmen/:id" element={<WartungsfirmenDetailPage />} />
                <Route path="medizingeraete" element={<MedizingeraetePage />} />
                <Route path="medizingeraete/:id" element={<MedizingeraeteDetailPage />} />
                <Route path="admin" element={<AdminPage />} />
                {/* <custom:routes> */}
                {/* </custom:routes> */}
              </Route>
            </Routes>
          </ActionsProvider>
        </HashRouter>
      </ErrorBusProvider>
    </ErrorBoundary>
  );
}
