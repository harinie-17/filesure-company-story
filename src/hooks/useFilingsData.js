import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchFilingsDataset } from '@/services/filingsService';
import { buildCompanyStory } from '@/services/companyStoryService';

/**
 * Loads /data/filings.json and runs the buildCompanyStory intelligence pipeline.
 * Supports loading, invalid/missing JSON, empty records, and retry.
 */
export function useFilingsData() {
  const [rawData, setRawData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [reloadToken, setReloadToken] = useState(0);

  const reload = useCallback(() => {
    setReloadToken((prev) => prev + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();

    async function load() {
      try {
        setLoading(true);
        setError(null);
        const dataset = await fetchFilingsDataset(controller.signal);
        setRawData(dataset);
      } catch (err) {
        if (err.name !== 'AbortError') {
          setRawData(null);
          setError(err.message || 'Unable to load the company filings dataset.');
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    load();

    return () => controller.abort();
  }, [reloadToken]);

  const story = useMemo(() => {
    if (!rawData) return null;
    return buildCompanyStory(rawData);
  }, [rawData]);

  return {
    rawData,
    story,
    loading,
    error,
    reload,
  };
}
