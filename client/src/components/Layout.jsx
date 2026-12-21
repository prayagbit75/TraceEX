import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Moon, Sun, PenLine, User, LogOut } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';
import { useAuth } from '../context/AuthContext';

export default function Layout({ children }) {
  const { isDark, toggleTheme } = useTheme();
  const { isAuthenticated, user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const navLinkClass = ({ isActive }) =>
    `text-sm transition-colors ${
      isActive
        ? 'text-stone-900 dark:text-stone-100 font-medium'
        : 'text-stone-500 dark:text-zinc-400 hover:text-stone-900 dark:hover:text-stone-100'
    }`;

  return (
    <div className="min-h-screen flex flex-col bg-canvas-light dark:bg-canvas-dark">
      <header className="sticky top-0 z-30 border-b border-line-light dark:border-line-dark bg-canvas-light/85 dark:bg-canvas-dark/85 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-6">
            <Link
              to="/"
              className="flex items-center gap-2 font-semibold tracking-tight text-stone-900 dark:text-stone-50"
            >
              <span className="inline-flex h-6 w-6 items-center justify-center rounded-md bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 text-xs font-bold">
                T
              </span>
              <span>TraceEX</span>
            </Link>

            <nav className="hidden sm:flex items-center gap-5">
              <NavLink to="/" end className={navLinkClass}>
                Explore
              </NavLink>
              {isAuthenticated && (
                <NavLink to="/profile" className={navLinkClass}>
                  My Profile
                </NavLink>
              )}
            </nav>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="p-2 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-subtle-light dark:text-zinc-400 dark:hover:text-stone-100 dark:hover:bg-subtle-dark transition-colors"
            >
              {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <Link
              to={isAuthenticated ? '/new' : '/auth'}
              state={!isAuthenticated ? { from: '/new' } : undefined}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 transition-colors"
            >
              <PenLine className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Write</span>
            </Link>

            {isAuthenticated ? (
              <div className="flex items-center gap-1">
                <Link
                  to="/profile"
                  title={user?.full_name || user?.email}
                  className="p-2 rounded-lg text-stone-600 hover:text-stone-900 hover:bg-subtle-light dark:text-zinc-300 dark:hover:text-stone-100 dark:hover:bg-subtle-dark transition-colors"
                >
                  <User className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={handleLogout}
                  title="Sign out"
                  aria-label="Sign out"
                  className="p-2 rounded-lg text-stone-500 hover:text-rose-600 hover:bg-subtle-light dark:text-zinc-400 dark:hover:text-rose-400 dark:hover:bg-subtle-dark transition-colors"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="px-3 py-1.5 rounded-lg text-sm text-stone-600 hover:text-stone-900 hover:bg-subtle-light dark:text-zinc-300 dark:hover:text-stone-100 dark:hover:bg-subtle-dark transition-colors"
              >
                Sign in
              </Link>
            )}
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {children}
      </main>

      <footer className="border-t border-line-light dark:border-line-dark py-6">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-stone-500 dark:text-zinc-500">
          <span>TraceEX — Memory-based OA questions & interview experiences.</span>
          <span>Anonymous posts never expose author identity.</span>
        </div>
      </footer>
    </div>
  );
}
