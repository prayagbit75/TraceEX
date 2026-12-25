import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Bookmark, KeyRound, PenLine } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ExperienceCard from '../components/ExperienceCard';
import Pagination from '../components/Pagination';

export default function ProfilePage() {
  const { setSession, refreshUser } = useAuth();
  const [tab, setTab] = useState('posts');
  const [profile, setProfile] = useState(null);
  const [stats, setStats] = useState({ experiences_count: 0, bookmarks_count: 0 });

  const [posts, setPosts] = useState([]);
  const [postsPagination, setPostsPagination] = useState(null);
  const [postsPage, setPostsPage] = useState(1);

  const [starred, setStarred] = useState([]);
  const [starredPagination, setStarredPagination] = useState(null);
  const [starredPage, setStarredPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState(null);

  // Password management state (driven strictly by profile.has_password from backend)
  const [showPasswordForm, setShowPasswordForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [pwMessage, setPwMessage] = useState('');
  const [pwError, setPwError] = useState('');
  const [pwSaving, setPwSaving] = useState(false);

  const fetchProfile = useCallback(async () => {
    try {
      const { data } = await api.get('/profile/me');
      setProfile(data?.data?.profile || null);
      setStats(data?.data?.stats || { experiences_count: 0, bookmarks_count: 0 });
    } catch (err) {
      setError(getApiError(err, 'Could not load profile.'));
    }
  }, []);

  const fetchPosts = useCallback(async (page) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/profile/experiences', { params: { page, limit: 10 } });
      setPosts(data?.data?.experiences || []);
      setPostsPagination(data?.data?.pagination || null);
    } catch (err) {
      setError(getApiError(err, 'Could not load your posts.'));
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchStarred = useCallback(async (page) => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/profile/bookmarks', { params: { page, limit: 10 } });
      setStarred(data?.data?.experiences || []);
      setStarredPagination(data?.data?.pagination || null);
    } catch (err) {
      setError(getApiError(err, 'Could not load starred experiences.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  useEffect(() => {
    if (tab === 'posts') fetchPosts(postsPage);
    else fetchStarred(starredPage);
  }, [tab, postsPage, starredPage, fetchPosts, fetchStarred]);

  const handleConfirmDelete = async (experienceId) => {
    try {
      await api.delete(`/experiences/${experienceId}`);
      setPosts((prev) => prev.filter((p) => p.id !== experienceId));
      setStats((prev) => ({
        ...prev,
        experiences_count: Math.max(0, prev.experiences_count - 1)
      }));
      setPendingDeleteId(null);
    } catch (err) {
      setError(getApiError(err, 'Could not delete experience.'));
    }
  };

  const handleUnstar = async (experienceId) => {
    try {
      await api.delete(`/bookmarks/${experienceId}`);
      setStarred((prev) => prev.filter((item) => item.id !== experienceId));
      setStats((prev) => ({
        ...prev,
        bookmarks_count: Math.max(0, prev.bookmarks_count - 1)
      }));
    } catch (err) {
      setError(getApiError(err, 'Could not remove bookmark.'));
    }
  };

  const hasPassword = profile?.has_password === true;

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    setPwError('');
    setPwMessage('');

    if (newPassword.length < 8) {
      setPwError('New password must be at least 8 characters.');
      return;
    }

    if (hasPassword) {
      if (newPassword === currentPassword) {
        setPwError('New password must be different from your current password.');
        return;
      }
      if (newPassword !== confirmPassword) {
        setPwError('Passwords do not match.');
        return;
      }

      setPwSaving(true);
      try {
        const { data } = await api.post('/auth/change-password', {
          currentPassword,
          newPassword
        });
        if (data?.data?.session) {
          setSession(data.data.session, data.data.user);
        }
        setPwMessage(data?.message || 'Password updated.');
        setCurrentPassword('');
        setNewPassword('');
        setConfirmPassword('');
      } catch (err) {
        setPwError(getApiError(err, 'Could not update password.'));
      } finally {
        setPwSaving(false);
      }
      return;
    }

    // Google-only user: set password without current password
    if (newPassword !== confirmPassword) {
      setPwError('Passwords do not match.');
      return;
    }

    setPwSaving(true);
    try {
      const { data } = await api.post('/auth/set-password', {
        newPassword,
        confirmPassword
      });
      if (data?.data?.session) {
        setSession(data.data.session, data.data.user);
      }
      setPwMessage(data?.message || 'Password set successfully.');
      setNewPassword('');
      setConfirmPassword('');
      // Refresh both profile and auth context so UI switches immediately to "Change password"
      await Promise.all([fetchProfile(), refreshUser()]);
    } catch (err) {
      setPwError(getApiError(err, 'Could not set password.'));
    } finally {
      setPwSaving(false);
    }
  };

  const tabClass = (active) =>
    `pb-3 text-sm font-medium border-b-2 transition-colors ${
      active
        ? 'border-stone-900 text-stone-900 dark:border-stone-100 dark:text-stone-100'
        : 'border-transparent text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100'
    }`;

  return (
    <div className="max-w-3xl mx-auto">
      <header className="pb-8 border-b border-line-light dark:border-line-dark">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h1 className="font-serif text-3xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
              {profile?.full_name || 'My Profile'}
            </h1>
            {profile?.email && (
              <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">{profile.email}</p>
            )}
            <div className="mt-4 flex items-center gap-5 text-xs text-stone-500 dark:text-zinc-400">
              <span>
                <strong className="text-stone-900 dark:text-stone-100 font-semibold">
                  {stats.experiences_count}
                </strong>{' '}
                posts
              </span>
              <span>
                <strong className="text-stone-900 dark:text-stone-100 font-semibold">
                  {stats.bookmarks_count}
                </strong>{' '}
                starred
              </span>
            </div>
          </div>

          {profile && (
            <button
              type="button"
              onClick={() => {
                setShowPasswordForm((v) => !v);
                setPwError('');
                setPwMessage('');
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-line-light dark:border-line-dark text-xs font-medium text-stone-600 dark:text-zinc-300 hover:bg-subtle-light dark:hover:bg-subtle-dark transition-colors"
            >
              <KeyRound className="h-3.5 w-3.5" />
              {hasPassword ? 'Change password' : 'Set a password'}
            </button>
          )}
        </div>

        {profile && showPasswordForm && (
          <form
            onSubmit={handlePasswordSubmit}
            className="mt-6 p-4 rounded-xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark space-y-3"
          >
            {!hasPassword && (
              <p className="text-xs text-stone-600 dark:text-zinc-300">
                You sign in with Google. Set a password if you also want to sign in with your email and password.
              </p>
            )}

            <div className={`grid grid-cols-1 gap-3 ${hasPassword ? 'sm:grid-cols-3' : 'sm:grid-cols-2'}`}>
              {hasPassword && (
                <input
                  type="password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Current password"
                  required
                  className="h-9 px-3 rounded-lg border border-line-light dark:border-line-dark bg-canvas-light dark:bg-canvas-dark text-sm focus:outline-none focus:border-stone-500"
                />
              )}
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="New password (min 8 chars)"
                required
                minLength={8}
                className="h-9 px-3 rounded-lg border border-line-light dark:border-line-dark bg-canvas-light dark:bg-canvas-dark text-sm focus:outline-none focus:border-stone-500"
              />
              <input
                type="password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Confirm new password"
                required
                minLength={8}
                className="h-9 px-3 rounded-lg border border-line-light dark:border-line-dark bg-canvas-light dark:bg-canvas-dark text-sm focus:outline-none focus:border-stone-500"
              />
            </div>

            {pwError && <p className="text-xs text-rose-500">{pwError}</p>}
            {pwMessage && <p className="text-xs text-emerald-500">{pwMessage}</p>}
            <div className="flex justify-end">
              <button
                type="submit"
                disabled={pwSaving}
                className="px-4 py-1.5 rounded-lg text-xs font-medium bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 disabled:opacity-50"
              >
                {pwSaving
                  ? 'Saving…'
                  : hasPassword
                    ? 'Update password'
                    : 'Set password'}
              </button>
            </div>
          </form>
        )}
      </header>

      <div className="mt-6 border-b border-line-light dark:border-line-dark flex items-center gap-6">
        <button type="button" onClick={() => setTab('posts')} className={tabClass(tab === 'posts')}>
          My Posts
        </button>
        <button type="button" onClick={() => setTab('starred')} className={tabClass(tab === 'starred')}>
          <span className="inline-flex items-center gap-1.5">
            <Bookmark className="h-3.5 w-3.5" />
            Starred
          </span>
        </button>
      </div>

      {error && (
        <div className="mt-6 p-3.5 rounded-lg border border-rose-500/20 bg-rose-500/10 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {pendingDeleteId && (
        <div className="mt-5 p-4 rounded-xl border border-rose-500/25 bg-rose-500/10 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-rose-700 dark:text-rose-300">
            Delete this post permanently? This cannot be undone.
          </p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setPendingDeleteId(null)}
              className="px-3 py-1.5 rounded-lg text-xs border border-line-light dark:border-line-dark text-stone-700 dark:text-zinc-300"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={() => handleConfirmDelete(pendingDeleteId)}
              className="px-3 py-1.5 rounded-lg text-xs font-medium bg-rose-600 text-white hover:bg-rose-700"
            >
              Delete
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500 dark:text-zinc-400">Loading…</div>
      ) : tab === 'posts' ? (
        posts.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-stone-500 dark:text-zinc-400">
              You haven&apos;t shared any experiences yet.
            </p>
            <Link
              to="/new"
              className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900"
            >
              <PenLine className="h-3.5 w-3.5" />
              Write your first post
            </Link>
          </div>
        ) : (
          <>
            {posts.map((exp) => (
              <ExperienceCard
                key={exp.id}
                experience={exp}
                showOwnerActions
                onDelete={(expId) => setPendingDeleteId(expId)}
              />
            ))}
            <Pagination pagination={postsPagination} onPageChange={setPostsPage} />
          </>
        )
      ) : starred.length === 0 ? (
        <div className="py-16 text-center">
          <p className="text-sm text-stone-500 dark:text-zinc-400">No starred experiences yet.</p>
          <Link
            to="/"
            className="mt-3 inline-block text-sm text-stone-700 dark:text-zinc-300 underline underline-offset-4"
          >
            Browse Explore feed
          </Link>
        </div>
      ) : (
        <>
          {starred.map((exp) => (
            <ExperienceCard
              key={exp.id}
              experience={exp}
              isBookmarked
              onToggleBookmark={handleUnstar}
            />
          ))}
          <Pagination pagination={starredPagination} onPageChange={setStarredPage} />
        </>
      )}
    </div>
  );
}
