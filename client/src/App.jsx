import { Component, lazy, Suspense } from 'react';
import { Route, Routes } from 'react-router-dom';
import AppLayout from './components/shell/AppLayout.jsx';
import AuthLayout from './components/shell/AuthLayout.jsx';
import ProtectedRoute from './components/ProtectedRoute.jsx';
import Home from './pages/Home.jsx';
const PlacesPage = lazy(() => import('./pages/PlacesPage.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
import NotFoundPage from './pages/NotFoundPage.jsx';
// Phase 2 pages (replace the Phase 1 placeholders ReportPage and LoginPage)
import Login from './pages/Login.jsx';
import Signup from './pages/Signup.jsx';
import AuthCallback from './pages/AuthCallback.jsx';
import Report from './pages/Report.jsx';
import ReportDetail from './pages/ReportDetail.jsx';
// Phase 3 page (replaces the Phase 1 placeholder MapPage)
const LiveMapPage = lazy(() => import('./pages/Map.jsx'));
// Phase 4 page (replaces the Phase 1 placeholder RoutesPage)
const RoutesComparisonPage = lazy(() => import('./pages/Routes.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));

function PageLoading() {
  return <p role="status" className="p-6 text-center text-sm text-muted-foreground">Loading FloodRoute module…</p>;
}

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
              <Suspense fallback={<PageLoading />}><Dashboard /></Suspense>
            </RouteErrorBoundary>
          }
        />
        {/* The public map stays open to everyone: no ProtectedRoute here. */}
        <Route path="map" element={<RouteErrorBoundary><Suspense fallback={<PageLoading />}><LiveMapPage /></Suspense></RouteErrorBoundary>} />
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
        <Route path="routes" element={<Suspense fallback={<PageLoading />}><RoutesComparisonPage /></Suspense>} />
        <Route path="places" element={<RouteErrorBoundary><Suspense fallback={<PageLoading />}><PlacesPage /></Suspense></RouteErrorBoundary>} />
        <Route path="admin" element={<Suspense fallback={<PageLoading />}><AdminPage /></Suspense>} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>

      <Route element={<AuthLayout />}>
        <Route path="login" element={<Login />} />
        <Route path="signup" element={<Signup />} />
        <Route path="admin/login" element={<Login adminMode />} />
        <Route path="auth/callback" element={<AuthCallback />} />
      </Route>
    </Routes>
  );
}
