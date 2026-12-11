import { Component } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from './components/shell/AppLayout.jsx';
import AuthLayout from './components/shell/AuthLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
import PlacesPage from './pages/PlacesPage.jsx';
import AdminPage from './pages/AdminPage.jsx';
import NotFoundPage from './pages/NotFoundPage.jsx';
// Phase 2 pages (replace the Phase 1 placeholders ReportPage and LoginPage)
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import Report from './pages/Report.jsx';
import ReportDetail from './pages/ReportDetail.jsx';
// Phase 3 page (replaces the Phase 1 placeholder MapPage)
import LiveMapPage from './pages/Map.jsx';
// Phase 4 page (replaces the Phase 1 placeholder RoutesPage)
import RoutesComparisonPage from './pages/Routes.jsx';
import Dashboard from './pages/Dashboard.jsx';

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (this.state.error) {
      return (
        <div role="alert" className="mx-auto max-w-xl rounded-xl border border-red-500/40 bg-red-500/10 p-5 text-sm text-red-700 dark:text-red-200">
          <p className="font-bold">Could not render this page.</p>
          <p className="mt-1 font-mono text-xs">{this.state.error?.message || String(this.state.error)}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export default function App() {
  return (
    <Routes>
      {/* Every page except log in / sign up shares the navy sidebar shell. */}
      <Route element={<AppLayout />}>
        <Route index element={<Home />} />
        <Route
          path="dashboard"
          element={
            <RouteErrorBoundary>
              <Dashboard />
            </RouteErrorBoundary>
          }
        />
        {/* The public map stays open to everyone: no ProtectedRoute here. */}
        <Route path="map" element={<RouteErrorBoundary><LiveMapPage /></RouteErrorBoundary>} />
        {/* Only submitting a report requires an account. */}
        <Route
          path="report"
          element={
            <ProtectedRoute>
              <Report />
            </ProtectedRoute>
          }
        />
        <Route path="reports/:id" element={<ReportDetail />} />
        <Route path="routes" element={<RoutesComparisonPage />} />
        <Route path="places" element={<RouteErrorBoundary><PlacesPage /></RouteErrorBoundary>} />
        {/* Placeholder only. Route protection is added in a later phase. */}
        <Route path="admin" element={<AdminPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="admin/login" element={<Login adminMode />} />
      </Route>
    </Routes>
  );
}
