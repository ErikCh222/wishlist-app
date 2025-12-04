import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import LandingPage from './pages/LandingPage';
import Dashboard from './pages/Dashboard';
import ListDetail from './pages/ListDetail';
import Profile from './pages/Profile';
import JoinList from './pages/JoinList';
import FeedbackButton from './components/FeedbackButton';

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/list/:id" element={<ListDetail />} />
          <Route path="/join/:token" element={<JoinList />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/login" element={<Navigate to="/dashboard" replace />} />
          <Route path="/signup" element={<Navigate to="/dashboard" replace />} />
        </Routes>
        <FeedbackButton />
      </Router>
    </AuthProvider>
  );
}

export default App;
