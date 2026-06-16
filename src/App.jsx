import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate, useLocation } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import Login from './pages/Login';
import Viewer from './pages/Viewer';
import Admin from './pages/Admin';
import SceneEdit from './pages/SceneEdit';

// Any authenticated user may view the tour.
function RequireAuth({ children }) {
  const { isAuthenticated } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  return children;
}

// Only admin/editor may reach the editor; view-only users are sent to the tour.
function RequireEditor({ children }) {
  const { isAuthenticated, canEdit } = useAuth();
  const location = useLocation();
  if (!isAuthenticated) return <Navigate to="/login" replace state={{ from: location }} />;
  if (!canEdit) return <Navigate to="/" replace />;
  return children;
}

function App() {
  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <Router>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/" element={<RequireAuth><Viewer /></RequireAuth>} />
            <Route path="/admin" element={<RequireEditor><Admin /></RequireEditor>} />
            <Route path="/admin/scene/:id" element={<RequireEditor><SceneEdit /></RequireEditor>} />
            <Route path="*" element={<PageNotFound />} />
          </Routes>
        </Router>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App
