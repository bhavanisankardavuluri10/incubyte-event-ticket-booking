import {
  BrowserRouter,
  Navigate,
  Outlet,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";
import { LoadingState } from "./components/Feedback";
import { SiteLayout } from "./components/SiteLayout";
import { AdminEventsPage } from "./features/admin/AdminEventsPage";
import { AuthProvider } from "./features/auth/AuthProvider";
import { useAuth } from "./features/auth/useAuth";
import {
  LoginPage,
  RegisterPage,
  VerifyEmailPage,
} from "./features/auth/AuthPages";
import { BookingsPage } from "./features/bookings/BookingsPage";
import { EventDetailPage } from "./features/events/EventDetailPage";
import { EventsPage } from "./features/events/EventsPage";

export function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </AuthProvider>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        <Route index element={<EventsPage />} />
        <Route path="events/:id" element={<EventDetailPage />} />
        <Route path="register" element={<RegisterPage />} />
        <Route path="verify-email" element={<VerifyEmailPage />} />
        <Route path="login" element={<LoginPage />} />
        <Route element={<RequireUser />}>
          <Route path="bookings" element={<BookingsPage />} />
        </Route>
        <Route element={<RequireAdmin />}>
          <Route path="admin" element={<AdminEventsPage />} />
        </Route>
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

function RequireUser() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingState label="Checking your session" />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <Outlet />;
}

function RequireAdmin() {
  const { user, isLoading } = useAuth();
  const location = useLocation();
  if (isLoading) return <LoadingState label="Checking permissions" />;
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  if (user.role !== "admin") return <AccessDeniedPage />;
  return <Outlet />;
}

function AccessDeniedPage() {
  return (
    <section className="access-denied">
      <p className="eyebrow">403 / PRIVATE AREA</p>
      <h1>Access denied.</h1>
      <p>This area is reserved for event administrators.</p>
      <a className="button button-dark" href="/">
        Back to discovery
      </a>
    </section>
  );
}

function NotFoundPage() {
  return (
    <section className="access-denied">
      <p className="eyebrow">404 / LOST IN THE CROWD</p>
      <h1>Page not found.</h1>
      <p>That route is not part of this event.</p>
      <a className="button button-dark" href="/">
        Back to discovery
      </a>
    </section>
  );
}
