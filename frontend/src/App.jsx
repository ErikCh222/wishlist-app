import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import ListDetail from './pages/ListDetail';
import Profile from './pages/Profile';
import JoinList from './pages/JoinList';
import GoogleCallback from './pages/GoogleCallback';
import FeedbackButton from './components/FeedbackButton';
import Footer from './components/Footer';
import PrivacyPolicy from './pages/PrivacyPolicy';

function AppRoutes() {
  const { loading } = useAuth();

  // Show loading screen while checking authentication
  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-primary-50 to-neutral-100 dark:from-neutral-900 dark:to-neutral-800 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-16 w-16 border-b-4 border-primary-500 mx-auto mb-4"></div>
          <p className="text-neutral-600 dark:text-neutral-300">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col min-h-screen bg-neutral-50 dark:bg-neutral-800">
      <div className="flex-grow">
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/list/:id" element={<ListDetail />} />
          <Route path="/join/:token" element={<JoinList />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/privacy" element={<PrivacyPolicy />} />
          <Route path="/auth/google/callback" element={<GoogleCallback />} />
          <Route path="/login" element={<Navigate to="/dashboard" replace />} />
          <Route path="/signup" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </div>
      <Footer />
      <FeedbackButton />
    </div>
  );
}


function App() {
  React.useEffect(() => {
    // Keep alive ping every 30 seconds
    const interval = setInterval(() => {
      // Using a lightweight endpoint. The root API endpoint is usually safe.
      // We use import('./services/api').then to avoid circular dependency issues if any,
      // though direct import is likely fine. We'll stick to direct import at top level.
      import('./services/api').then(({ default: api }) => {
        api.get('/').catch(err => {
          // Silently fail or debug log
          console.debug('Keep alive ping failed:', err);
        });
      });
    }, 30000);

    return () => clearInterval(interval);
  }, []);

  return (
    <AuthProvider>
      <Router>
        <AppRoutes />
      </Router>
    </AuthProvider>
  );
}

export default App;
