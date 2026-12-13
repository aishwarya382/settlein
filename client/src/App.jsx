import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext.jsx';
import { LanguageProvider } from './context/LanguageContext.jsx';
import { BottomTabLayout } from './components/BottomTabLayout.jsx';
import { ChecklistPage } from './pages/ChecklistPage.jsx';
import { LockerPage } from './pages/LockerPage.jsx';
import { LanguagePage } from './pages/LanguagePage.jsx';
import { AreasPage } from './pages/AreasPage.jsx';
import { CommunityPage } from './pages/CommunityPage.jsx';
import { AssistantPage } from './pages/AssistantPage.jsx';
import { PlannerPage } from './pages/PlannerPage.jsx';
import { LoginPage } from './pages/LoginPage.jsx';
import { RegisterPage } from './pages/RegisterPage.jsx';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) return <div className="card">Loading...</div>;
  if (!user) return <Navigate to="/login" replace />;
  return children;
}

function Placeholder({ title }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      <p style={{ color: 'var(--muted)', fontSize: '0.9rem' }}>Coming in the next phase.</p>
    </div>
  );
}

export function App() {
  return (
    <AuthProvider>
      <LanguageProvider>
        <BrowserRouter>
        <Routes>
          <Route element={<BottomTabLayout />}>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <ChecklistPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/locker"
              element={
                <ProtectedRoute>
                  <LockerPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/language"
              element={
                <ProtectedRoute>
                  <LanguagePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/areas"
              element={
                <ProtectedRoute>
                  <AreasPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/community"
              element={
                <ProtectedRoute>
                  <CommunityPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/assistant"
              element={
                <ProtectedRoute>
                  <AssistantPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/planner"
              element={
                <ProtectedRoute>
                  <PlannerPage />
                </ProtectedRoute>
              }
            />
          </Route>
        </Routes>
      </BrowserRouter>
      </LanguageProvider>
    </AuthProvider>
  );
}

export default App;
