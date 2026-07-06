import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom'
import RecruitersPage from "./pages/RecruitersPage";
import { ProtectedRoute, PublicRoute } from './components/auth/ProtectedRoute'
import { AppLayout } from './components/layout/AppLayout'
import { AuthProvider } from './contexts/AuthContext'
import { SettingsProvider } from './contexts/SettingsContext'
import { ThemeProvider } from './contexts/ThemeContext'
import { CandidateFormPage } from './pages/CandidateFormPage'
import { CandidatesPage } from './pages/CandidatesPage'
import { ClientsPage } from './pages/ClientsPage'
import { FounderDashboard } from './pages/FounderDashboard'
import { HomePage } from './pages/HomePage'
import { JobsPage } from './pages/JobsPage'
import { LoginPage } from './pages/LoginPage'
import { NotificationsPage } from './pages/NotificationsPage'
import ReportsPage from './pages/ReportsPage'
import { TeamManagementPage } from './pages/TeamManagementPage'
import { SettingsPage } from './pages/SettingsPage'

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <AuthProvider>
          <SettingsProvider>
            <Routes>
              <Route element={<PublicRoute />}>
                <Route path="/login" element={<LoginPage />} />
              </Route>

              <Route element={<ProtectedRoute />}>
                <Route element={<AppLayout />}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/dashboard" element={<FounderDashboard />} />
                  <Route path="/recruiters" element={<RecruitersPage />} />
                  <Route path="/candidates" element={<CandidatesPage />} />
                  <Route path="/candidates/new" element={<CandidateFormPage />} />
                  <Route path="/candidates/:id/edit" element={<CandidateFormPage />} />
                  <Route path="/clients" element={<ClientsPage />} />
                  <Route path="/jobs" element={<JobsPage />} />
                  <Route path="/reports" element={<ReportsPage />} />
                  <Route path="/notifications" element={<NotificationsPage />} />
                  <Route path="/teams" element={<TeamManagementPage />} />
                  <Route path="/settings" element={<SettingsPage />} />
                </Route>
              </Route>

              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SettingsProvider>
        </AuthProvider>
      </ThemeProvider>
    </BrowserRouter>
  )
}