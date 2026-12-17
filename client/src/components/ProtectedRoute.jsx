import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { Loading } from './StateMessage';

/**
 * Guards routes that require authentication (and optionally a household).
 */
export default function ProtectedRoute({ requireHousehold = true }) {
  const { user, household, loading } = useAuth();
  const location = useLocation();

  if (loading) {
    return (
      <main className="page">
        <Loading label="Checking your session" />
      </main>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace state={{ from: location }} />;
  }

  if (requireHousehold && !household) {
    return <Navigate to="/household" replace />;
  }

  return <Outlet />;
}
