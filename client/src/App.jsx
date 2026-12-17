import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import ProtectedRoute from './components/ProtectedRoute';
import AppShell from './components/AppShell';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import HouseholdPage from './pages/HouseholdPage';
import DashboardPage from './pages/DashboardPage';
import RadarPage from './pages/RadarPage';
import RecipesPage from './pages/RecipesPage';
import ReportPage from './pages/ReportPage';
import ShoppingPage from './pages/ShoppingPage';
import StyleguidePage from './pages/StyleguidePage';

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/styleguide" element={<StyleguidePage />} />

            <Route element={<ProtectedRoute requireHousehold={false} />}>
              <Route element={<AppShell />}>
                <Route path="/household" element={<HouseholdPage />} />
              </Route>
            </Route>

            <Route element={<ProtectedRoute requireHousehold />}>
              <Route element={<AppShell />}>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/radar" element={<RadarPage />} />
                <Route path="/recipes" element={<RecipesPage />} />
                <Route path="/shopping" element={<ShoppingPage />} />
                <Route path="/report" element={<ReportPage />} />
              </Route>
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
