import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, EyeOff } from 'lucide-react';
import api, { getApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import CompanySelect from '../components/CompanySelect';
import RichTextEditor from '../components/RichTextEditor';

const CURRENT_YEAR = new Date().getFullYear();
const TYPES = ['OA', 'Interview'];
const RESULTS = ['Selected', 'Offer', 'Rejected', 'Pending'];

export default function EditorPage() {
  const { id } = useParams();
  const isEditMode = Boolean(id);
  const navigate = useNavigate();
  const { user } = useAuth();

  const [companyId, setCompanyId] = useState('');
  const [selectedCompany, setSelectedCompany] = useState(null);
  const [title, setTitle] = useState('');
  const [role, setRole] = useState('');
  const [year, setYear] = useState(CURRENT_YEAR);
  const [type, setType] = useState('Interview');
  const [result, setResult] = useState('Selected');
  const [content, setContent] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);

  const [loading, setLoading] = useState(isEditMode);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isEditMode) return undefined;
    let active = true;
    setLoading(true);

    api
      .get('/profile/experiences', { params: { page: 1, limit: 50 } })
      .then(({ data }) => {
        if (!active) return;
        const list = data?.data?.experiences || [];
        const match = list.find((e) => e.id === id);
        if (!match) {
          setError('Experience not found or you do not have permission to edit it.');
          return;
        }
        setCompanyId(match.company_id || '');
        setSelectedCompany(match.company || null);
        setTitle(match.title || '');
        setRole(match.role || '');
        setYear(match.year || CURRENT_YEAR);
        setType(match.type || 'Interview');
        setResult(match.result || 'Selected');
        setContent(match.content || '');
        setIsAnonymous(Boolean(match.is_anonymous));
      })
      .catch((err) => {
        if (active) setError(getApiError(err, 'Could not load experience for editing.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id, isEditMode, user?.id]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!companyId) {
      setError('Please select a company (or add one using "Other").');
      return;
    }
    if (title.trim().length < 3) {
      setError('Title must be at least 3 characters.');
      return;
    }
    if (role.trim().length < 2) {
      setError('Role must be at least 2 characters.');
      return;
    }
    const plainText = content.replace(/<[^>]+>/g, '').trim();
    if (!plainText) {
      setError('Please write your experience content.');
      return;
    }

    const payload = {
      company_id: companyId,
      title: title.trim(),
      role: role.trim(),
      year: Number(year),
      type,
      result,
      content,
      is_anonymous: isAnonymous
    };

    setSubmitting(true);
    try {
      if (isEditMode) {
        await api.put(`/experiences/${id}`, payload);
        navigate(`/experiences/${id}`);
      } else {
        const { data } = await api.post('/experiences', payload);
        const createdId = data?.data?.experience?.id;
        navigate(createdId ? `/experiences/${createdId}` : '/profile');
      }
    } catch (err) {
      setError(getApiError(err, 'Could not save experience.'));
    } finally {
      setSubmitting(false);
    }
  };

  const labelClass = 'block text-xs font-medium text-stone-600 dark:text-zinc-400 mb-1.5';
  const inputClass =
    'w-full h-10 px-3 rounded-lg border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark text-sm text-stone-900 dark:text-stone-100 placeholder:text-stone-400 dark:placeholder:text-zinc-500 focus:outline-none focus:border-stone-400 dark:focus:border-zinc-600 transition-colors';

  if (loading) {
    return (
      <div className="max-w-3xl mx-auto py-16 text-center text-sm text-stone-500 dark:text-zinc-400">
        Loading editor…
      </div>
    );
  }

  return (
    <div className="max-w-3xl mx-auto">
      <div className="mb-6">
        <Link
          to={isEditMode ? '/profile' : '/'}
          className="inline-flex items-center gap-1.5 text-sm text-stone-500 hover:text-stone-900 dark:text-zinc-400 dark:hover:text-stone-100 transition-colors"
        >
          <ArrowLeft className="h-4 w-4" />
          Back
        </Link>
        <h1 className="mt-4 font-serif text-3xl font-medium tracking-tight text-stone-900 dark:text-stone-50">
          {isEditMode ? 'Edit experience' : 'Share an experience'}
        </h1>
        <p className="mt-1.5 text-sm text-stone-500 dark:text-zinc-400">
          Help fellow students prepare with clear OA questions, round structures, and takeaways.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-3.5 rounded-lg border border-rose-500/20 bg-rose-500/10 text-sm text-rose-600 dark:text-rose-400">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <label className={labelClass}>Title</label>
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="e.g. Google SDE Intern OA — 2026"
            className={`${inputClass} font-serif text-lg h-12`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className={labelClass}>Company</label>
            <CompanySelect
              value={companyId}
              selectedCompany={selectedCompany}
              onChange={(nextId, nextCompany) => {
                setCompanyId(nextId);
                setSelectedCompany(nextCompany);
              }}
            />
          </div>

          <div>
            <label className={labelClass}>Role</label>
            <input
              type="text"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              placeholder="e.g. SDE Intern, Backend Engineer"
              className={inputClass}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className={labelClass}>Year</label>
            <input
              type="number"
              min={2000}
              max={2100}
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className={inputClass}
            />
          </div>

          <div>
            <label className={labelClass}>Type</label>
            <select value={type} onChange={(e) => setType(e.target.value)} className={inputClass}>
              {TYPES.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className={labelClass}>Result</label>
            <select value={result} onChange={(e) => setResult(e.target.value)} className={inputClass}>
              {RESULTS.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className={labelClass}>Experience & Questions</label>
          <RichTextEditor value={content} onChange={setContent} />
        </div>

        <div className="p-4 rounded-xl border border-line-light dark:border-line-dark bg-surface-light dark:bg-surface-dark flex items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <EyeOff className="h-4 w-4 text-stone-500 dark:text-zinc-400 mt-0.5 shrink-0" />
            <div>
              <p className="text-sm font-medium text-stone-900 dark:text-stone-100">
                Post anonymously
              </p>
              <p className="text-xs text-stone-500 dark:text-zinc-400 mt-0.5">
                Public views will show &ldquo;Anonymous&rdquo; with no author ID, name, or email. You will still see this post under My Profile.
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isAnonymous}
            onClick={() => setIsAnonymous((prev) => !prev)}
            className={`relative inline-flex h-6 w-11 shrink-0 rounded-full border-2 border-transparent transition-colors cursor-pointer ${
              isAnonymous ? 'bg-stone-900 dark:bg-stone-100' : 'bg-stone-300 dark:bg-zinc-700'
            }`}
          >
            <span
              className={`inline-block h-5 w-5 rounded-full bg-white dark:bg-zinc-900 transform transition-transform ${
                isAnonymous ? 'translate-x-5' : 'translate-x-0'
              }`}
            />
          </button>
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            to={isEditMode ? '/profile' : '/'}
            className="px-4 py-2 rounded-lg text-sm text-stone-600 dark:text-zinc-400 hover:bg-subtle-light dark:hover:bg-subtle-dark transition-colors"
          >
            Cancel
          </Link>
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-lg text-sm font-medium bg-stone-900 text-stone-50 hover:bg-stone-700 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-300 disabled:opacity-50 transition-colors"
          >
            {submitting
              ? isEditMode
                ? 'Saving…'
                : 'Publishing…'
              : isEditMode
                ? 'Save changes'
                : 'Publish'}
          </button>
        </div>
      </form>
    </div>
  );
}
