import { BrowserRouter, Navigate, Route, Routes } from 'react-router';
import { RequireAuth } from '../features/auth/components/RequireAuth';
import { RequireRole } from '../features/auth/components/RequireRole';
import { LoginPage } from '../features/auth/pages/LoginPage';
import { MainLayout } from '../layouts/MainLayout';
import { pageRoutes } from './routes.config';

export function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route element={<RequireAuth />}>
          <Route element={<MainLayout />}>
            {pageRoutes.map(({ path, title, component: Page, roles }) => (
              <Route
                key={path}
                path={path}
                element={
                  <RequireRole roles={roles}>
                    <Page title={title} />
                  </RequireRole>
                }
              />
            ))}
          </Route>
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
