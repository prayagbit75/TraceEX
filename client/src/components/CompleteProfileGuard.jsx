import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

const ALLOWED_PATHS_WITHOUT_NAME = new Set([
  '/auth',
  '/auth/callback',
  '/reset-password'
]);

// Redirect authenticated users whose full_name is empty to finish profile setup first
export default function CompleteProfileGuard({ children }) {
  const { isAuthenticated, user, loading } = useAuth();
  const location = useLocation();

  if (
    !loading &&
    isAuthenticated &&
    !user?.full_name?.trim() &&
    !ALLOWED_PATHS_WITHOUT_NAME.has(location.pathname)
  ) {
    return (
      <Navigate
        to="/auth?step=complete-profile"
        replace
        state={{ from: location.pathname + location.search }}
      />
    );
  }

  return children;
}
