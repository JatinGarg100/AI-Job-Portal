import { type ReactNode } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.js';

interface Props {
  children: ReactNode;
  allowedRoles?: Array<'candidate' | 'recruiter'>;
}

/**
 * Wraps routes that require authentication.
 * Optionally restricts access to specific roles.
 * Preserves the original requested route in state for post-login redirection.
 */
export default function ProtectedRoute({ children, allowedRoles }: Props) {
  const { isAuthenticated, user } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles && user && !allowedRoles.includes(user.role)) {
    const destination = user.role === 'recruiter' ? '/recruiter/dashboard' : '/dashboard';
    return <Navigate to={destination} replace />;
  }

  return <>{children}</>;
}
