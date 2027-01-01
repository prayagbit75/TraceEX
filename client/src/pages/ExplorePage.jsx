import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Search, X } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import ExperienceCard from '../components/ExperienceCard';
import Pagination from '../components/Pagination';
import LoginWallModal from '../components/LoginWallModal';
import { POST_TYPES } from '../utils/constants';

const MIN_YEAR = 2000;
const MAX_YEAR = new Date().getFullYear() + 1;
const RESULTS = ['Selected', 'Rejected'];

const isValidYear = (val) => {
  if (!/^\d{4}$/.test(val)) return false;
  const num = Number(val);
  return num >= MIN_YEAR && num <= MAX_YEAR;
};

const readInitialFilters = (searchParams) => {
  const rawResult = searchParams.get('result') || '';
  const rawYear = (searchParams.get('year') || '').trim();
  const rawType = searchParams.get('type') || '';
  return {
    company: searchParams.get('company') || '',
    role: searchParams.get('role') || '',
    year: isValidYear(rawYear) ? rawYear : '',
    type: POST_TYPES.includes(rawType) ? rawType : '',
    // Ignore stale/invalid URL values like ?result=Waiting or ?result=Waitlisted
    result: RESULTS.includes(rawResult) ? rawResult : ''
  };
};

export default function ExplorePage() {
  const { isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [filters, setFilters] = useState(() => readInitialFilters(searchParams));
  const [appliedFilters, setAppliedFilters] = useState(() => readInitialFilters(searchParams));
  const [yearInput, setYearInput] = useState(() => {
    const rawYear = (searchParams.get('year') || '').replace(/\D/g, '').slice(0, 4);
    return isValidYear(rawYear) ? rawYear : '';
  });
  const [yearError, setYearError] = useState('');
  const [page, setPage] = useState(1);
  const yearDidMountRef = useRef(false);

  const [experiences, setExperiences] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [bookmarkedIds, setBookmarkedIds] = useState(new Set());
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [lockedReturnTo, setLockedReturnTo] = useState(null);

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
  }, [appliedFilters, page, isAuthenticated, fetchExperiences]);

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

  const syncUrlParams = useCallback(
    (nextFilters) => {
      const next = {};
      Object.entries(nextFilters).forEach(([k, v]) => {
        if (v) next[k] = v;
      });
      setSearchParams(next, { replace: true });
    },
    [setSearchParams]
  );

  // Strip invalid ?result= or ?year= from initial URL without reloading or jumping scroll
  useEffect(() => {
    const rawResult = searchParams.get('result');
    const rawYear = searchParams.get('year');
    const rawType = searchParams.get('type');
    const hasInvalidResult = Boolean(rawResult && !RESULTS.includes(rawResult));
    const hasInvalidYear = Boolean(rawYear && !isValidYear(rawYear.trim()));
    const hasInvalidType = Boolean(rawType && !POST_TYPES.includes(rawType));
    if (hasInvalidResult || hasInvalidYear || hasInvalidType) {
      const cleaned = readInitialFilters(searchParams);
      setFilters(cleaned);
      setAppliedFilters(cleaned);
      syncUrlParams(cleaned);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Debounce year input (400ms): apply only when empty or valid 4-digit year in MIN_YEAR..MAX_YEAR
  useEffect(() => {
    if (!yearDidMountRef.current) {
      yearDidMountRef.current = true;
      return undefined;
    }

    const timer = setTimeout(() => {
      if (yearInput === '') {
        setYearError('');
        if (filters.year) {
          const next = { ...filters, year: '' };
          setFilters(next);
          setAppliedFilters(next);
          syncUrlParams(next);
          setPage(1);
        }
        return;
      }

      if (yearInput.length < 4) {
        setYearError('');
        return;
      }

      if (!isValidYear(yearInput)) {
        setYearError(`Enter a year between ${MIN_YEAR} and ${MAX_YEAR}.`);
        return;
      }

      setYearError('');
      if (filters.year !== yearInput) {
        const next = { ...filters, year: yearInput };
        setFilters(next);
        setAppliedFilters(next);
        syncUrlParams(next);
        setPage(1);
      }
    }, 400);

    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [yearInput]);

  const handleClearYear = () => {
    setYearInput('');
    setYearError('');
    if (filters.year) {
      const next = { ...filters, year: '' };
      setFilters(next);
      setAppliedFilters(next);
      syncUrlParams(next);
      setPage(1);
    }
  };

  const handleApplyFilters = (e) => {
    e.preventDefault();
    const safeYear =
      yearInput === '' ? '' : isValidYear(yearInput) ? yearInput : filters.year;
    if (yearInput.length === 4 && !isValidYear(yearInput)) {
      setYearError(`Enter a year between ${MIN_YEAR} and ${MAX_YEAR}.`);
      return;
    }
    const next = { ...filters, year: safeYear };
    setFilters(next);
    setPage(1);
    setAppliedFilters(next);
    syncUrlParams(next);
  };

  const handleSelectChange = (key, value) => {
    const next = { ...filters, [key]: value };
    setFilters(next);
    setPage(1);
    setAppliedFilters(next);
    syncUrlParams(next);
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

      <div className="mb-6 pb-6 border-b border-line-light dark:border-line-dark">
        <form
          onSubmit={handleApplyFilters}
          className="flex flex-wrap items-center gap-2.5"
        >
          <div className="relative w-full sm:flex-1 sm:min-w-[190px]">
            <Search className="h-3.5 w-3.5 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={filters.company}
              onChange={(e) => setFilters((f) => ({ ...f, company: e.target.value }))}
              placeholder="Company (e.g. Google)"
              aria-label="Filter by company"
              className={`${inputClass} w-full pl-8`}
            />
          </div>

          <input
            type="text"
            value={filters.role}
            onChange={(e) => setFilters((f) => ({ ...f, role: e.target.value }))}
            placeholder="Role (e.g. SDE)"
            aria-label="Filter by role"
            className={`${inputClass} w-full sm:flex-1 sm:min-w-[150px]`}
          />

          <div className="relative w-full sm:w-[116px] shrink-0">
            <input
              type="text"
              inputMode="numeric"
              maxLength={4}
              value={yearInput}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, '').slice(0, 4);
                setYearInput(digits);
              }}
              placeholder="Year"
              aria-label="Filter by year (e.g. 2025)"
              title={`Year (${MIN_YEAR}–${MAX_YEAR})`}
              className={`${inputClass} w-full pr-7 font-mono tabular-nums`}
            />
            {yearInput && (
              <button
                type="button"
                onClick={handleClearYear}
                aria-label="Clear year filter"
                title="Clear year"
                className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded text-stone-400 hover:text-stone-900 dark:text-zinc-500 dark:hover:text-stone-100 transition-colors"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <select
            value={filters.type}
            onChange={(e) => handleSelectChange('type', e.target.value)}
            aria-label="Filter by type"
            className={`${inputClass} w-full sm:w-[130px] pr-7 shrink-0`}
          >
            <option value="">All types</option>
            {POST_TYPES.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          <select
            value={filters.result}
            onChange={(e) => handleSelectChange('result', e.target.value)}
            aria-label="Filter by result"
            className={`${inputClass} w-full sm:w-[140px] pr-7 shrink-0`}
          >
            <option value="">All results</option>
            {RESULTS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>

          <button
            type="submit"
            className="h-9 px-3.5 rounded-lg bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 text-xs font-medium hover:opacity-90 shrink-0"
          >
            Go
          </button>
        </form>

        {yearError && (
          <p className="mt-2 text-xs text-rose-600 dark:text-rose-400" role="alert">
            {yearError}
          </p>
        )}
      </div>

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
            {Object.values(appliedFilters).some(Boolean)
              ? 'Try adjusting your filters.'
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
                onLockedClick={
                  !isAuthenticated ? (expId) => setLockedReturnTo(`/experiences/${expId}`) : undefined
                }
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

      <LoginWallModal
        open={Boolean(lockedReturnTo)}
        returnTo={lockedReturnTo || '/'}
        onClose={() => setLockedReturnTo(null)}
      />
    </div>
  );
}
