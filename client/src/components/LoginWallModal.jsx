import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Lock, X } from 'lucide-react';

export default function LoginWallModal({ open, returnTo = '/', onClose }) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose?.();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="login-wall-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-2xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark p-6 shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="absolute right-3 top-3 p-1.5 rounded-lg text-stone-400 hover:text-stone-900 hover:bg-subtle-light dark:text-zinc-500 dark:hover:text-stone-100 dark:hover:bg-subtle-dark transition-colors"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 inline-flex h-10 w-10 items-center justify-center rounded-xl bg-subtle-light dark:bg-subtle-dark text-stone-700 dark:text-zinc-200">
          <Lock className="h-4 w-4" />
        </div>

        <h2
          id="login-wall-title"
          className="font-serif text-xl font-medium tracking-tight text-stone-900 dark:text-stone-50"
        >
          Log in or create an account to read this experience
        </h2>
        <p className="mt-2 text-sm text-stone-500 dark:text-zinc-400">
          Get full access to interview questions, approaches, and code snippets shared by students.
        </p>

        <div className="mt-6 flex flex-col gap-2.5">
          <Link
            to="/auth"
            state={{ from: returnTo }}
            className="w-full h-10 inline-flex items-center justify-center rounded-lg bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 text-sm font-medium transition-colors"
          >
            Sign in
          </Link>
          <Link
            to="/auth?mode=register"
            state={{ from: returnTo }}
            className="w-full h-10 inline-flex items-center justify-center rounded-lg border border-line-light dark:border-line-dark text-stone-800 dark:text-stone-100 hover:bg-subtle-light dark:hover:bg-subtle-dark text-sm font-medium transition-colors"
          >
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}
