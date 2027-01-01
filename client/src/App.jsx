import { Navigate, Route, Routes } from 'react-router-dom';
import Layout from './components/Layout';
import ProtectedRoute from './components/ProtectedRoute';
import CompleteProfileGuard from './components/CompleteProfileGuard';
import ExplorePage from './pages/ExplorePage';
import ExperienceDetailPage from './pages/ExperienceDetailPage';
import AuthPage from './pages/AuthPage';
import AuthCallbackPage from './pages/AuthCallbackPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import EditorPage from './pages/EditorPage';
import ProfilePage from './pages/ProfilePage';

export default function App() {
  return (
    <Layout>
      <CompleteProfileGuard>
        <Routes>
          <Route path="/" element={<ExplorePage />} />
          <Route path="/experiences/:id" element={<ExperienceDetailPage />} />
          <Route path="/experience/:id" element={<ExperienceDetailPage />} />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/auth/callback" element={<AuthCallbackPage />} />
          <Route path="/reset-password" element={<ResetPasswordPage />} />
          <Route
            path="/new"
            element={
              <ProtectedRoute>
                <EditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/experiences/:id/edit"
            element={
              <ProtectedRoute>
                <EditorPage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route
            path="/settings"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </CompleteProfileGuard>
    </Layout>
  );
}
