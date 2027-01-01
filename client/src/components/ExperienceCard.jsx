import { Link } from 'react-router-dom';
import { BadgeCheck, Bookmark, EyeOff, Pencil, Trash2 } from 'lucide-react';
import { formatDate, getResultBadgeClass, stripHtmlExcerpt } from '../utils/badges';

export default function ExperienceCard({
  experience,
  showOwnerActions = false,
  isBookmarked = false,
  onToggleBookmark,
  onDelete,
  onLockedClick
}) {
  const companyName = experience.company?.name || 'Unknown Company';
  const isVerified = Boolean(experience.company?.is_verified);
  const displayTitle =
    experience.title || `${companyName} — ${experience.role} (${experience.type})`;
  const previewText = experience.preview ?? stripHtmlExcerpt(experience.content);

  const cardBody = (
    <>
      <h2 className="font-serif text-xl sm:text-[22px] font-medium tracking-tight text-stone-900 dark:text-stone-50 group-hover:underline decoration-stone-400 dark:decoration-zinc-600 underline-offset-4">
        {displayTitle}
      </h2>
      {previewText && (
        <p className="mt-2 text-sm leading-relaxed text-stone-500 dark:text-zinc-400 line-clamp-2">
          {previewText}
        </p>
      )}
    </>
  );

  return (
    <article className="group py-6 border-b border-line-light dark:border-line-dark last:border-b-0">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs mb-2">
            <span className="inline-flex items-center gap-1 font-medium text-stone-800 dark:text-stone-200">
              {companyName}
              {isVerified && (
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
            {showOwnerActions && experience.is_anonymous && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full border border-stone-300/70 dark:border-zinc-700 text-[11px] text-stone-500 dark:text-zinc-400">
                <EyeOff className="h-3 w-3" />
                Posted anonymously
              </span>
            )}
          </div>

          {onLockedClick ? (
            <button
              type="button"
              onClick={() => onLockedClick(experience.id)}
              className="block w-full text-left group-hover:opacity-90"
            >
              {cardBody}
            </button>
          ) : (
            <Link to={`/experiences/${experience.id}`} className="block group-hover:opacity-90">
              {cardBody}
            </Link>
          )}

          <div className="mt-3 flex items-center gap-3 text-xs text-stone-500 dark:text-zinc-500">
            <span>{experience.author || 'Anonymous'}</span>
            {experience.created_at && (
              <>
                <span className="text-stone-300 dark:text-zinc-700">·</span>
                <span>{formatDate(experience.created_at)}</span>
              </>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0 pt-1">
          {onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(experience.id, isBookmarked)}
              title={isBookmarked ? 'Remove bookmark' : 'Star experience'}
              aria-label={isBookmarked ? 'Remove bookmark' : 'Star experience'}
              className={`p-2 rounded-lg transition-colors ${
                isBookmarked
                  ? 'text-amber-500 bg-amber-500/10 hover:bg-amber-500/20'
                  : 'text-stone-400 hover:text-stone-900 hover:bg-subtle-light dark:text-zinc-500 dark:hover:text-stone-100 dark:hover:bg-subtle-dark'
              }`}
            >
              <Bookmark className={`h-4 w-4 ${isBookmarked ? 'fill-current' : ''}`} />
            </button>
          )}

          {showOwnerActions && (
            <>
              <Link
                to={`/experiences/${experience.id}/edit`}
                title="Edit experience"
                className="p-2 rounded-lg text-stone-400 hover:text-stone-900 hover:bg-subtle-light dark:text-zinc-500 dark:hover:text-stone-100 dark:hover:bg-subtle-dark transition-colors"
              >
                <Pencil className="h-4 w-4" />
              </Link>
              <button
                type="button"
                onClick={() => onDelete?.(experience.id)}
                title="Delete experience"
                aria-label="Delete experience"
                className="p-2 rounded-lg text-stone-400 hover:text-rose-600 hover:bg-rose-500/10 dark:text-zinc-500 dark:hover:text-rose-400 transition-colors"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
