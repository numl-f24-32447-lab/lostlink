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
import Sightings from './pages/Sightings';
import SightingDetail from './pages/SightingDetail';
import Admin from './pages/Admin';
import Tasks from './pages/Tasks';
import OrgPage from './pages/OrgPage';
import Flags from './pages/Flags';
import MapView from './pages/MapView';
import Referrals from './pages/Referrals';
import AuditLogs from './pages/AuditLogs';
import Reports from './pages/Reports';
import CaseSearch from './pages/CaseSearch';
import DuplicateCases from './pages/DuplicateCases';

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
        <Route path="/cases/new" element={<ProtectedRoute roles={['family_reporter', 'org_partner']}><NewCase /></ProtectedRoute>} />
        <Route path="/cases/:id" element={<ProtectedRoute><CaseDetail /></ProtectedRoute>} />
        <Route path="/sightings" element={<ProtectedRoute roles={['case_officer', 'admin', 'volunteer']}><Sightings /></ProtectedRoute>} />
        <Route path="/sightings/:id" element={<ProtectedRoute><SightingDetail /></ProtectedRoute>} />
        <Route path="/admin" element={<ProtectedRoute roles={['admin']}><Admin /></ProtectedRoute>} />
        <Route path="/tasks" element={<ProtectedRoute roles={['volunteer', 'org_partner']}><Tasks /></ProtectedRoute>} />
        <Route path="/organization" element={<ProtectedRoute roles={['org_partner']}><OrgPage /></ProtectedRoute>} />
        <Route path="/flags" element={<ProtectedRoute roles={['case_officer', 'admin']}><Flags /></ProtectedRoute>} />
        <Route path="/map" element={<ProtectedRoute><MapView /></ProtectedRoute>} />
        
        <Route
  path="/referrals"
  element={
    <ProtectedRoute roles={['org_partner']}>
      <Referrals />
    </ProtectedRoute>
  }
/>

<Route
  path="/audit-logs"
  element={
    <ProtectedRoute roles={['admin']}>
      <AuditLogs />
    </ProtectedRoute>
  }
/>

<Route
  path="/reports"
  element={
    <ProtectedRoute roles={['admin', 'case_officer']}>
      <Reports />
    </ProtectedRoute>
  }
/>


<Route
  path="/case-search"
  element={
    <ProtectedRoute roles={['case_officer', 'admin']}>
      <CaseSearch />
    </ProtectedRoute>
  }
/>

<Route
  path="/duplicate-cases"
  element={
    <ProtectedRoute roles={['case_officer', 'admin']}>
      <DuplicateCases />
    </ProtectedRoute>
  }
/>


        <Route path="*" element={<p className="container">Page not found</p>} />
        </Routes>
    </>
  );
}