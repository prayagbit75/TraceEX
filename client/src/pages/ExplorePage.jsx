import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { RotateCcw, Search } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ExperienceCard from '../components/ExperienceCard';
import Pagination from '../components/Pagination';

const INITIAL_FILTERS = {
  company: '',
  role: '',
  year: '',
  type: '',
  result: ''
};

const CURRENT_YEAR = new Date().getFullYear();
const YEARS = Array.from({ length: 8 }, (_, i) => CURRENT_YEAR + 1 - i);
const TYPES = ['OA', 'Interview'];
const RESULTS = ['Selected', 'Offer', 'Rejected', 'Pending'];

export default function ExplorePage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [appliedFilters, setAppliedFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);

  const [experiences, setExperiences] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchExperiences = useCallback(async (activeFilters, activePage) => {
    setLoading(true);
    setError('');
    try {
      const params = { page: activePage, limit: 10 };
      Object.entries(activeFilters).forEach(([key, val]) => {
        if (val) params[key] = val;
      });
      const { data } = await api.get('/experiences', { params });
      setExperiences(data?.data?.experiences || []);
      setPagination(data?.data?.pagination || null);
    } catch (err) {
      setError(getApiError(err, 'Could not load experiences.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchExperiences(appliedFilters, page);
  }, [appliedFilters, page, fetchExperiences]);

  useEffect(() => {
    if (!isAuthenticated) {
      setBookmarkedIds(new Set());
      return;
    }
    let active = true;
    api
      .get('/profile/bookmarks', { params: { page: 1, limit: 50 } })
      .then(({ data }) => {
        if (!active) return;
        const ids = (data?.data?.experiences || []).map((e) => e.id);
        setBookmarkedIds(new Set(ids));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [isAuthenticated]);

  const handleApplyFilters = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedFilters({ ...filters });
  };

  const handleSelectChange = (key, value) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    setPage(1);
    setAppliedFilters(next);
  };

  const handleReset = () => {
    setFilters(INITIAL_FILTERS);
    setAppliedFilters(INITIAL_FILTERS);
    setPage(1);
  };

  const handleToggleBookmark = async (experienceId, currentlyBookmarked) => {
    if (!isAuthenticated) {
      navigate('/auth', { state: { from: '/' } });
      return;
    }

    setBookmarkedIds((prev) => {
      const next = new Set(prev);
      if (currentlyBookmarked) next.delete(experienceId);
      else next.add(experienceId);
      return next;
    });

    try {
      if (currentlyBookmarked) {
        await api.delete(`/bookmarks/${experienceId}`);
      } else {
        await api.post(`/bookmarks/${experienceId}`);
      }
    } catch {
      // Revert optimistic toggle on failure
      setBookmarkedIds((prev) => {
        const next = new Set(prev);
        if (currentlyBookmarked) next.add(experienceId);
        else next.delete(experienceId);
        return next;
      });
    }
  };

  const hasActiveFilters = Object.values(appliedFilters).some(Boolean);

  const inputClass =
    'h-9 px-3 rounded-lg border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-stone-400 dark:focus:border-zinc-600 transition-colors';

  return (
    <div>
      <section className="mb-8">
        <h1 className="font-serif text-3xl sm:text-4xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
          Explore experiences
        </h1>
        <p className="mt-2 text-sm sm:text-[15px] text-stone-500 dark:text-zinc-400 max-w-2xl">
          Memory-based online assessment questions and real interview notes shared by students.
        </p>
      </section>

      <form
        onSubmit={handleApplyFilters}
        className="mb-6 pb-6 border-b border-line-light dark:border-line-dark grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5"
      >
        <div className="relative lg:col-span-2">
          <Search className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={filters.company}
            onChange={(e) => setFilters((f) => ({ ...f, company: e.target.value }))}
            placeholder="Company (e.g. Google)"
            className={`${inputClass} w-full pl-8`}
          />
        </div>

        <input
          type="text"
          value={filters.role}
          onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
          placeholder="Role (e.g. SDE)"
          className={`${inputClass} w-full`}
        />

        <select
          value={filters.year}
          onChange={(e) => handleSelectChange('year', e.target.value)}
          className={inputClass}
        >
          <option value="">All years</option>
          {YEARS.map((y) => (
            <option key={y} value={y}>
              {y}
            </option>
          ))}
        </select>

        <select
          value={filters.type}
          onChange={(e) => handleSelectChange('type', e.target.value)}
          className={inputClass}
        >
          <option value="">All types</option>
          {TYPES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>

        <div className="flex gap-2">
          <select
            value={filters.result}
            onChange={(e) => handleSelectChange('result', e.target.value)}
            className={`${inputClass} flex-1 min-w-0`}
          >
            <option value="">Result</option>
            {RESULTS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="h-9 px-3 rounded-lg bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 text-xs font-medium hover:opacity-90 shrink-0"
          >
            Go
          </button>

          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              title="Reset filters"
              aria-label="Reset filters"
              className="h-9 w-9 inline-flex items-center justify-center rounded-lg border border-line-light dark:border-line-dark text-stone-500 hover:text-stone-900 dark:hover:text-stone-100 shrink-0"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </form>

      {error && (
        <div className="mb-6 p-3.5 rounded-lg border border-rose-500/20 bg-rose-500/10 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      {loading ? (
        <div className="space-y-6 py-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="pb-6 border-b border-line-light dark:border-line-dark animate-pulse">
              <div className="h-3 w-40 rounded bg-stone-200 dark:bg-zinc-800 mb-3" />
              <div className="h-6 w-2/3 rounded bg-stone-200 dark:bg-zinc-800 mb-2" />
              <div className="h-4 w-1/3 rounded bg-stone-200 dark:bg-zinc-800 mb-3" />
              <div className="h-4 w-full rounded bg-stone-200 dark:bg-zinc-800" />
            </div>
          ))}
        </div>
      ) : experiences.length === 0 ? (
        <div className="py-20 text-center">
          <p className="text-base font-medium text-stone-800 dark:text-stone-200">
            No experiences found
          </p>
          <p className="mt-1 text-sm text-stone-500 dark:text-zinc-400">
            {hasActiveFilters
              ? 'Try clearing or broadening your filters.'
              : 'Be the first to share an OA or interview experience.'}
          </p>
        </div>
      ) : (
        <>
          <div>
            {experiences.map((exp) => (
              <ExperienceCard
                key={exp.id}
                experience={exp}
                isBookmarked={bookmarkedIds.has(exp.id)}
                onToggleBookmark={handleToggleBookmark}
              />
            ))}
          </div>
          <Pagination
            pagination={pagination}
            onPageChange={(nextPage) => {
              setPage(nextPage);
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          />
        </>
      )}
    </div>
  );
}
