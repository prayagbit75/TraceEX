import { useEffect, useRef, useState } from 'react';
import { BadgeCheck, Check, ChevronDown, Plus, Search } from 'lucide-react';
import api, { getApiError } from '../api/client';

export default function CompanySelect({ value, selectedCompany, onChange }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [companies, setCompanies] = useState([]);
  const [loading, setLoading] = useState(false);
  const [addingOther, setAddingOther] = useState(false);
  const [newName, setNewName] = useState('');
  const [creating, setCreating] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const { data } = await api.get('/companies', {
          params: { search: search.trim(), page: 1, limit: 25 }
        });
        if (active) {
          setCompanies(data?.data?.companies || []);
        }
      } catch {
        if (active) setCompanies([]);
      } finally {
        if (active) setLoading(false);
      }
    }, 200);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [open, search]);

  const handleSelect = (company) => {
    onChange(company.id, company);
    setOpen(false);
    setAddingOther(false);
    setNewName('');
    setError('');
    setNotice('');
  };

  const handleCreateOther = async (e) => {
    e.preventDefault();
    const trimmed = newName.trim();
    if (trimmed.length < 2) {
      setError('Company name must be at least 2 characters.');
      return;
    }

    setCreating(true);
    setError('');
    setNotice('');

    try {
      const { data } = await api.post('/companies', { name: trimmed });
      const created = data?.data?.company;
      if (created) {
        handleSelect(created);
      }
    } catch (err) {
      const existing = err?.response?.data?.data?.company;
      if (err?.response?.status === 409 && existing) {
        onChange(existing.id, existing);
        setNotice(`"${existing.name}" already exists — selected it for you.`);
        setAddingOther(false);
        setNewName('');
        setOpen(false);
      } else {
        setError(getApiError(err, 'Could not add company.'));
      }
    } finally {
      setCreating(false);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className="w-full h-10 px-3 rounded-lg border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark text-sm flex items-center justify-between gap-2 text-left hover:border-stone-400 dark:hover:border-zinc-600 transition-colors"
      >
        <span className={selectedCompany ? 'text-stone-900 dark:text-stone-100 inline-flex items-center gap-1.5' : 'text-stone-400 dark:text-zinc-500'}>
          {selectedCompany ? (
            <>
              {selectedCompany.name}
              {selectedCompany.is_verified && <BadgeCheck className="h-3.5 w-3.5 text-sky-500" />}
            </>
          ) : (
            'Select a company…'
          )}
        </span>
        <ChevronDown className="h-4 w-4 text-stone-400 shrink-0" />
      </button>

      {notice && (
        <p className="mt-1.5 text-xs text-emerald-600 dark:text-emerald-400">{notice}</p>
      )}

      {open && (
        <div className="absolute z-40 mt-1.5 w-full rounded-xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark shadow-lg overflow-hidden">
          <div className="p-2 border-b border-line-light dark:border-line-dark flex items-center gap-2">
            <Search className="h-4 w-4 text-stone-400 shrink-0 ml-1" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search companies…"
              className="w-full bg-transparent text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none py-1"
              autoFocus
            />
          </div>

          <div className="max-h-56 overflow-y-auto py-1">
            {loading ? (
              <div className="px-3 py-4 text-xs text-center text-stone-500 dark:text-zinc-400">
                Searching…
              </div>
            ) : companies.length === 0 ? (
              <div className="px-3 py-4 text-xs text-center text-stone-500 dark:text-zinc-400">
                No matching companies found.
              </div>
            ) : (
              companies.map((company) => (
                <button
                  key={company.id}
                  type="button"
                  onClick={() => handleSelect(company)}
                  className="w-full px-3 py-2 text-sm flex items-center justify-between gap-2 hover:bg-subtle-light dark:hover:bg-subtle-dark text-left transition-colors"
                >
                  <span className="inline-flex items-center gap-1.5 text-stone-900 dark:text-stone-100 truncate">
                    {company.name}
                    {company.is_verified && <BadgeCheck className="h-3.5 w-3.5 text-sky-500 shrink-0" />}
                  </span>
                  {value === company.id && <Check className="h-4 w-4 text-stone-500 shrink-0" />}
                </button>
              ))
            )}
          </div>

          <div className="border-t border-line-light dark:border-line-dark p-2 bg-canvas-light/60 dark:bg-canvas-dark/60">
            {!addingOther ? (
              <button
                type="button"
                onClick={() => {
                  setAddingOther(true);
                  setNewName(search);
                  setError('');
                }}
                className="w-full px-2.5 py-1.5 rounded-lg text-xs font-medium text-stone-700 dark:text-zinc-300 hover:bg-subtle-light dark:hover:bg-subtle-dark flex items-center gap-1.5 transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                Other (add a new company)
              </button>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newName}
                    onChange={(e) => setNewName(e.target.value)}
                    placeholder="Enter company name"
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleCreateOther(e);
                    }}
                    className="flex-1 h-8 px-2.5 rounded-md border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark text-xs text-stone-900 dark:text-stone-100 focus:outline-none focus:border-stone-500"
                  />
                  <button
                    type="button"
                    disabled={creating}
                    onClick={handleCreateOther}
                    className="px-3 h-8 rounded-md bg-stone-900 text-stone-50 dark:bg-stone-100 dark:text-stone-900 text-xs font-medium hover:opacity-90 disabled:opacity-50"
                  >
                    {creating ? 'Adding…' : 'Add'}
                  </button>
                </div>
                {error && <p className="text-[11px] text-rose-500">{error}</p>}
                <p className="text-[11px] text-stone-500 dark:text-zinc-500">
                  New companies are saved as unverified until reviewed.
                </p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
