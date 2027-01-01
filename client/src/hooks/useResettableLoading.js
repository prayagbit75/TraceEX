import { useCallback, useEffect, useState } from 'react';

// Shared submit/loading state that never gets stuck after bfcache Back, tab switch, or step change
export default function useResettableLoading(resetKey) {
  const [loading, setLoading] = useState(false);
  const resetLoading = useCallback(() => setLoading(false), []);

  useEffect(() => {
    setLoading(false);

    const handlePageShow = () => setLoading(false);
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        setLoading(false);
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      window.removeEventListener('pageshow', handlePageShow);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [resetKey]);

  return [loading, setLoading, resetLoading];
}
