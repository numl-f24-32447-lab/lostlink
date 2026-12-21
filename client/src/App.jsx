import { Routes, Route } from 'react-router-dom';
import Navbar from './components/Navbar';
import ProtectedRoute from './components/ProtectedRoute';
import Home from './pages/Home';
import Login from './pages/Login';
import Register from './pages/Register';
import Dashboard from './pages/Dashboard';
import PublicCase from './pages/PublicCase';
import Notifications from './pages/Notifications';
import MyCases from './pages/MyCases';
import NewCase from './pages/NewCase';
import CaseDetail from './pages/CaseDetail';

export default function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/dashboard" element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
        <Route path="/case/:ref" element={<PublicCase />} />
        <Route path="/notifications" element={<ProtectedRoute><Notifications /></ProtectedRoute>} />
        <Route path="/cases" element={<ProtectedRoute><MyCases /></ProtectedRoute>} />
        <Route path="/cases/new" element={<ProtectedRoute roles={['family_reporter']}><NewCase /></ProtectedRoute>} />
        <Route path="/cases/:id" element={<ProtectedRoute><CaseDetail /></ProtectedRoute>} />
        <Route path="*" element={<p className="container">Page not found</p>} />
      </Routes>
    </>
  );
}