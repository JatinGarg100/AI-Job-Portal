import { BrowserRouter, Routes, Route, Outlet } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext.js';
import { ThemeProvider } from './context/ThemeContext.js';
import ProtectedRoute from './components/ProtectedRoute.js';
import AppLayout from './components/AppLayout.js';
import ErrorBoundary from './components/ErrorBoundary.js';
import LandingPage from './pages/LandingPage.js';
import LoginPage from './pages/auth/LoginPage.js';
import RegisterPage from './pages/auth/RegisterPage.js';
import DashboardPage from './pages/DashboardPage.js';
import ProfilePage from './pages/candidate/ProfilePage.js';
import ResumeUploadPage from './pages/candidate/ResumeUploadPage.js';
import ResumeAnalysisPage from './pages/candidate/ResumeAnalysisPage.js';
import CompanyProfilePage from './pages/recruiter/CompanyProfilePage.js';
import RecruiterDashboardPage from './pages/recruiter/RecruiterDashboardPage.js';
import RecruiterJobsPage from './pages/recruiter/RecruiterJobsPage.js';
import JobFormPage from './pages/recruiter/JobFormPage.js';
import JobBoardPage from './pages/candidate/JobBoardPage.js';
import JobDetailPage from './pages/candidate/JobDetailPage.js';
import MyApplicationsPage from './pages/candidate/MyApplicationsPage.js';
import SavedJobsPage from './pages/candidate/SavedJobsPage.js';
import ApplicantsPage from './pages/recruiter/ApplicantsPage.js';
import NotificationsPage from './pages/NotificationsPage.js';
import NotFoundPage from './pages/NotFoundPage.js';

export default function App() {
  return (
    <AuthProvider>
      <ThemeProvider>
        <BrowserRouter>
          <ErrorBoundary>
            <Routes>
              {/* ── Public Routes (Always opens LandingPage at '/') ── */}
              <Route path="/" element={<LandingPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* ── Protected Workspace (Single persistent AppLayout) ── */}
              <Route
                element={
                  <ProtectedRoute>
                    <AppLayout />
                  </ProtectedRoute>
                }
              >
                {/* Common Authenticated Routes */}
                <Route path="/dashboard" element={<DashboardPage />} />
                <Route path="/jobs" element={<JobBoardPage />} />
                <Route path="/jobs/:id" element={<JobDetailPage />} />
                <Route path="/notifications" element={<NotificationsPage />} />

                {/* Candidate-Only Routes */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['candidate']}>
                      <Outlet />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/candidate/profile" element={<ProfilePage />} />
                  <Route path="/candidate/resume" element={<ResumeUploadPage />} />
                  <Route path="/candidate/analysis" element={<ResumeAnalysisPage />} />
                  <Route path="/applications" element={<MyApplicationsPage />} />
                  <Route path="/saved-jobs" element={<SavedJobsPage />} />
                </Route>

                {/* Recruiter-Only Routes */}
                <Route
                  element={
                    <ProtectedRoute allowedRoles={['recruiter']}>
                      <Outlet />
                    </ProtectedRoute>
                  }
                >
                  <Route path="/recruiter/dashboard" element={<RecruiterDashboardPage />} />
                  <Route path="/recruiter/company" element={<CompanyProfilePage />} />
                  <Route path="/recruiter/jobs" element={<RecruiterJobsPage />} />
                  <Route path="/recruiter/jobs/new" element={<JobFormPage />} />
                  <Route path="/recruiter/jobs/:id/edit" element={<JobFormPage />} />
                  <Route path="/recruiter/jobs/:id/applicants" element={<ApplicantsPage />} />
                </Route>
              </Route>

              {/* ── 404 Fallback ── */}
              <Route path="*" element={<NotFoundPage />} />
            </Routes>
          </ErrorBoundary>
        </BrowserRouter>
      </ThemeProvider>
    </AuthProvider>
  );
}
