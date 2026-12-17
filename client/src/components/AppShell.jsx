import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function AppShell() {
  const { user, household, logout } = useAuth();

  return (
    <div className="shell">
      <header className="topbar">
        <div className="topbar-inner">
          <Link to={household ? '/' : '/household'} className="wordmark">
            Shelf<b>Life</b>
          </Link>

          <nav className="nav" aria-label="Primary">
            {household && (
              <>
                <NavLink to="/" end>
                  Shelves
                </NavLink>
                <NavLink to="/radar">Expiry radar</NavLink>
                <NavLink to="/recipes">Cook</NavLink>
                <NavLink to="/shopping">Shopping list</NavLink>
                <NavLink to="/report">Waste report</NavLink>
              </>
            )}
            <NavLink to="/household">Household</NavLink>
          </nav>

          <div className="whoami">
            <span>
              {user?.name}
              {household ? ` · ${household.name}` : ''}
            </span>
            <button type="button" className="btn btn-sm btn-quiet" onClick={logout}>
              Log out
            </button>
          </div>
        </div>
      </header>

      <main className="page">
        <Outlet />
      </main>
    </div>
  );
}
