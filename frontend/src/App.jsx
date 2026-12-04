import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import LoginPage from './pages/LoginPage';
import HomePage from './pages/HomePage';
import ClientsPage from './pages/ClientsPage';
import ClientsEditPage from './pages/ClientsEditPage';
import ProjectsPage from './pages/ProjectsPage';
import ProjectsEditPage from './pages/ProjectsEditPage';
import TagsPage from './pages/TagsPage';
import TagsEditPage from './pages/TagsEditPage';
import TasksPage from './pages/TasksPage';
import TasksEditPage from './pages/TasksEditPage';
import ReportsPage from './pages/ReportsPage';
import ReportDetailPage from './pages/ReportDetailPage';
import ReportsEditPage from './pages/ReportsEditPage';
import PrintPreviewPage from './pages/PrintPreviewPage';
import DayDetailPage from './pages/DayDetailPage';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return <div className="loading">Loading...</div>;
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

function AppRoutes() {
  const { user } = useAuth();

  return (
    <Routes>
      <Route path="/login" element={!user ? <LoginPage /> : <Navigate to="/" replace />} />
      <Route path="/" element={<ProtectedRoute><HomePage /></ProtectedRoute>} />
      <Route path="/clients" element={<ProtectedRoute><ClientsPage /></ProtectedRoute>} />
      <Route path="/clients/:id/edit" element={<ProtectedRoute><ClientsEditPage /></ProtectedRoute>} />
      <Route path="/projects" element={<ProtectedRoute><ProjectsPage /></ProtectedRoute>} />
      <Route path="/projects/:id/edit" element={<ProtectedRoute><ProjectsEditPage /></ProtectedRoute>} />
      <Route path="/tags" element={<ProtectedRoute><TagsPage /></ProtectedRoute>} />
      <Route path="/tags/:id/edit" element={<ProtectedRoute><TagsEditPage /></ProtectedRoute>} />
      <Route path="/tasks" element={<ProtectedRoute><TasksPage /></ProtectedRoute>} />
      <Route path="/tasks/:id/edit" element={<ProtectedRoute><TasksEditPage /></ProtectedRoute>} />
      <Route path="/reports" element={<ProtectedRoute><ReportsPage /></ProtectedRoute>} />
      <Route path="/reports/:reportId" element={<ProtectedRoute><ReportDetailPage /></ProtectedRoute>} />
      <Route path="/reports/:id/edit" element={<ProtectedRoute><ReportsEditPage /></ProtectedRoute>} />
      <Route path="/reports/:reportId/print" element={<ProtectedRoute><PrintPreviewPage /></ProtectedRoute>} />
      <Route path="/reports/:reportId/days/:dayOfMonth" element={<ProtectedRoute><DayDetailPage /></ProtectedRoute>} />
    </Routes>
  );
}

export default function App() {
  return (
    <Router>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </Router>
  );
}
