import { Link, NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../features/auth/useAuth";

export function SiteLayout() {
  const { user, logout } = useAuth();
  return (
    <div className="site-shell">
      <a className="skip-link" href="#main-content">
        Skip to content
      </a>
      <header className="site-header">
        <Link className="brand" to="/" aria-label="CrowdCue home">
          <span className="brand-mark">C</span>
          <span>CROWDCUE</span>
        </Link>
        <nav className="primary-nav" aria-label="Main navigation">
          <NavLink to="/">Discover</NavLink>
          {user ? <NavLink to="/bookings">My bookings</NavLink> : null}
          {user?.role === "admin" ? (
            <NavLink to="/admin">Manage events</NavLink>
          ) : null}
        </nav>
        <div className="account-nav">
          {user ? (
            <>
              <span className="account-name">{user.name}</span>
              <button className="text-button" onClick={logout}>
                Sign out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/login">Sign in</NavLink>
              <NavLink className="nav-join" to="/register">
                Create account
              </NavLink>
            </>
          )}
        </div>
      </header>
      <main id="main-content" className="page-content">
        <Outlet />
      </main>
      <footer className="site-footer">
        <span>CROWDCUE</span>
        <span>Find Your Crowd. Book Your Moment.</span>
        <span className="footer-note">
          Demo reservation · No payment processing
        </span>
      </footer>
    </div>
  );
}
