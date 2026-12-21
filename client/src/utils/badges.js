export const getResultBadgeClass = (result = '') => {
  const normalized = result.toLowerCase();
  if (normalized.includes('select') || normalized.includes('offer')) {
    return 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20';
  }
  if (normalized.includes('reject')) {
    return 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20';
  }
  if (normalized.includes('pend') || normalized.includes('wait')) {
    return 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20';
  }
  return 'bg-stone-200/70 text-stone-700 dark:bg-zinc-800 dark:text-zinc-300 border-stone-300/70 dark:border-zinc-700';
};

export const formatDate = (isoString) => {
  if (!isoString) return '';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  });
};

export const stripHtmlExcerpt = (html = '', maxLength = 160) => {
  const text = html.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
  if (text.length <= maxLength) return text;
  return `${text.slice(0, maxLength).trimEnd()}…`;
};
