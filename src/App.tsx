import { useEffect } from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import Landing from './pages/Landing';
import Auth from './pages/Auth';
import PassagerHome from './pages/passager/PassagerHome';
import ChauffeurHome from './pages/chauffeur/ChauffeurHome';
import AdminHome from './pages/admin/AdminHome';
import ProtectedRoute from './components/ProtectedRoute';
import { useStore } from './store/useStore';

export default function App() {
  useEffect(() => {
    const interval = setInterval(() => useStore.getState().tick(), 1000);
    return () => clearInterval(interval);
  }, []);

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Landing />} />
        <Route path="/connexion" element={<Auth />} />
        <Route
          path="/passager"
          element={
            <ProtectedRoute role="passager">
              <PassagerHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/chauffeur"
          element={
            <ProtectedRoute role="chauffeur">
              <ChauffeurHome />
            </ProtectedRoute>
          }
        />
        <Route
          path="/admin"
          element={
            <ProtectedRoute role="admin">
              <AdminHome />
            </ProtectedRoute>
          }
        />
      </Routes>
    </BrowserRouter>
  );
}
