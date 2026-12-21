import { ChevronLeft, ChevronRight } from 'lucide-react';

export default function Pagination({ pagination, onPageChange }) {
  if (!pagination || pagination.totalPages <= 1) return null;

  const { page, totalPages } = pagination;

  return (
    <div className="mt-8 pt-6 border-t border-line-light dark:border-line-dark flex items-center justify-between text-sm">
      <button
        type="button"
        disabled={page <= 1}
        onClick={() => onPageChange(page - 1)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-light dark:border-line-dark text-stone-700 dark:text-zinc-300 hover:bg-subtle-light dark:hover:bg-subtle-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        <ChevronLeft className="h-4 w-4" />
        Previous
      </button>

      <span className="text-xs text-stone-500 dark:text-zinc-400">
        Page {page} of {totalPages}
      </span>

      <button
        type="button"
        disabled={page >= totalPages}
        onClick={() => onPageChange(page + 1)}
        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-line-light dark:border-line-dark text-stone-700 dark:text-zinc-300 hover:bg-subtle-light dark:hover:bg-subtle-dark disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Next
        <ChevronRight className="h-4 w-4" />
      </button>
    </div>
  );
}
