import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, BadgeCheck, Bookmark, Lock, Pencil, Trash2 } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import RichTextViewer from '../components/RichTextViewer';
import { formatDate, getResultBadgeClass } from '../utils/badges';

export default function ExperienceDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const { user, isAuthenticated, loading: authLoading } = useAuth();
  const returnTo = location.pathname + location.search;

  const [experience, setExperience] = useState(null);
  const [isBookmarked, setIsBookmarked] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authRequired, setAuthRequired] = useState(false);
  const [error, setError] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (authLoading) return undefined;

    if (!isAuthenticated) {
      setAuthRequired(true);
      setExperience(null);
      setLoading(false);
      return undefined;
    }

    let active = true;
    setAuthRequired(false);
    setLoading(true);
    setError('');

    api
      .get(`/experiences/${id}`)
      .then(({ data }) => {
        if (active) setExperience(data?.data?.experience || null);
      })
      .catch((err) => {
        if (!active) return;
        if (err?.response?.status === 401) {
          setAuthRequired(true);
        } else {
          setError(getApiError(err, 'Experience not found.'));
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isAuthenticated, authLoading]);

  useEffect(() => {
    if (!isAuthenticated) {
      setIsBookmarked(false);
      return;
    }
    let active = true;
    api
      .get('/profile/bookmarks', { params: { page: 1, limit: 50 } })
      .then(({ data }) => {
        if (!active) return;
        const found = (data?.data?.experiences || []).some((e) => e.id === id);
        setIsBookmarked(found);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [id, isAuthenticated]);

  const handleToggleBookmark = async () => {
    if (!isAuthenticated) {
      navigate('/auth', { state: { from: `/experiences/${id}` } });
      return;
    }
    const prev = isBookmarked;
    setIsBookmarked(!prev);
    try {
      if (prev) {
        await api.delete(`/bookmarks/${id}`);
      } else {
        await api.post(`/bookmarks/${id}`);
      }
    } catch {
      setIsBookmarked(prev);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    try {
      await api.delete(`/experiences/${id}`);
      navigate('/profile');
    } catch (err) {
      setError(getApiError(err, 'Failed to delete experience.'));
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  if (authLoading || loading) {
    return (
      <div className="max-w-3xl mx-auto py-8 animate-pulse space-y-4">
        <div className="h-4 w-24 rounded bg-stone-200 dark:bg-zinc-800" />
        <div className="h-10 w-3/4 rounded bg-stone-200 dark:bg-zinc-800" />
        <div className="h-4 w-1/2 rounded bg-stone-200 dark:bg-zinc-800" />
        <div className="pt-6 space-y-3">
          <div className="h-4 w-full rounded bg-stone-200 dark:bg-zinc-800" />
          <div className="h-4 w-5/6 rounded bg-stone-200 dark:bg-zinc-800" />
          <div className="h-32 w-full rounded-xl bg-stone-200 dark:bg-zinc-800" />
        </div>
      </div>
    );
  }

  if (authRequired) {
    return (
      <div className="max-w-md mx-auto py-16">
        <div className="rounded-2xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark p-7 text-center">
          <div className="mx-auto mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-subtle-light dark:bg-subtle-dark text-stone-700 dark:text-zinc-200">
            <Lock className="h-5 w-5" />
          </div>
          <h1 className="font-serif text-2xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
            Log in or create an account to read this experience
          </h1>
          <p className="mt-2 text-sm text-stone-500 dark:text-zinc-400">
            Sign in to view full interview rounds, questions, and code solutions.
          </p>
          <div className="mt-6 flex flex-col sm:flex-row gap-2.5">
            <Link
              to="/auth"
              state={{ from: returnTo }}
              className="flex-1 h-10 inline-flex items-center justify-center rounded-lg bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 text-sm font-medium transition-colors"
            >
              Sign in
            </Link>
            <Link
              to="/auth?mode=register"
              state={{ from: returnTo }}
              className="flex-1 h-10 inline-flex items-center justify-center rounded-lg border border-line-light dark:border-line-dark text-stone-800 dark:text-stone-100 hover:bg-subtle-light dark:hover:bg-subtle-dark text-sm font-medium transition-colors"
            >
              Create account
            </Link>
          </div>
          <Link
            to="/"
            className="mt-5 inline-flex items-center gap-1.5 text-xs text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            Back to Explore
          </Link>
        </div>
      </div>
    );
  }

  if (error || !experience) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center">
        <p className="text-base font-medium text-stone-800 dark:text-stone-200">
          {error || 'Experience not found.'}
        </p>
        <Link
          to="/"
          className="mt-4 inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Explore
        </Link>
      </div>
    );
  }

  const isOwner = Boolean(user?.id && experience.author_id && user.id === experience.author_id);
  const companyName = experience.company?.name || 'Unknown Company';
  const displayTitle =
    experience.title || `${companyName} — ${experience.role} (${experience.type})`;

  return (
    <article className="max-w-3xl mx-auto">
      <div className="mb-8 flex items-center justify-between gap-4">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Explore
        </Link>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={handleToggleBookmark}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors ${
              isBookmarked
                ? 'border-amber-500/30 bg-amber-500/10 text-amber-600 dark:text-amber-400'
                : 'border-line-light dark:border-line-dark text-stone-600 dark:text-zinc-300 hover:bg-subtle-light dark:hover:bg-subtle-dark'
            }`}
          >
            <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current' : ''}`} />
            {isBookmarked ? 'Starred' : 'Star'}
          </button>

          {isOwner && (
            <>
              <Link
                to={`/experiences/${id}/edit`}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-light dark:border-line-dark text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-subtle-light dark:hover:bg-subtle-dark transition-colors"
              >
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Link>
              <button
                type="button"
                onClick={() => setConfirmDelete((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-light dark:border-line-dark text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </button>
            </>
          )}
        </div>
      </div>

      {confirmDelete && (
        <div className="mb-6 p-4 rounded-xl border border-rose-500/25 bg-rose-500/10 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-rose-700 dark:text-rose-300">
            Delete this experience permanently? This cannot be undone.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setConfirmDelete(false)}
              className="px-3 py-1.5 rounded-lg text-xs border border-line-light dark:border-line-dark text-stone-700 dark:text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={deleting}
              onClick={handleDelete}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
            >
              {deleting ? 'Deleting…' : 'Confirm delete'}
            </button>
          </div>
        </div>
      )}

      <header className="pb-8 border-b border-line-light dark:border-line-dark">
        <div className="flex flex-wrap items-center gap-2 text-xs mb-4">
          <span className="inline-flex items-center gap-1 font-medium text-stone-900 dark:text-stone-100">
            {experience.company?.name || 'Unknown Company'}
            {experience.company?.is_verified && (
              <BadgeCheck className="h-3.5 w-3.5 text-sky-500" title="Verified company" />
            )}
          </span>
          <span className="text-stone-300 dark:text-zinc-700">·</span>
          <span className="text-stone-500 dark:text-zinc-400">{experience.type}</span>
          <span className="text-stone-300 dark:text-zinc-700">·</span>
          <span className="text-stone-500 dark:text-zinc-400">{experience.year}</span>
          <span
            className={`inline-flex items-center px-2 py-0.5 rounded-full border text-[11px] font-medium ${getResultBadgeClass(
              experience.result
            )}`}
          >
            {experience.result}
          </span>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-stone-900 dark:text-stone-50 leading-tight">
          {displayTitle}
        </h1>

        <p className="mt-2.5 text-base text-stone-600 dark:text-zinc-400">
          {experience.role} · {experience.year}
        </p>

        <div className="mt-5 flex items-center gap-3 text-sm text-stone-500 dark:text-zinc-500">
          <span className="text-stone-700 dark:text-zinc-300 font-medium">
            {experience.author || 'Anonymous'}
          </span>
          {experience.created_at && (
            <>
              <span className="text-stone-300 dark:text-zinc-700">·</span>
              <span>{formatDate(experience.created_at)}</span>
            </>
          )}
        </div>
      </header>

      <section className="py-8">
        <RichTextViewer html={experience.content} />
      </section>
    </article>
  );
}
