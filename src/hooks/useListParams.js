import { useEffect, useMemo, useState } from 'react';

// Pagination / sorting / search state for server-side tables. Search is debounced.
export function useListParams({ perPage = 20, sortBy = '', sortDir = 'asc' } = {}) {
  const [page, setPage] = useState(1);
  const [per, setPer] = useState(perPage);
  const [sort, setSort] = useState({ by: sortBy, dir: sortDir });
  const [input, setInput] = useState('');
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({});

  useEffect(() => {
    const t = setTimeout(() => { setQ(input.trim()); setPage(1); }, 350);
    return () => clearTimeout(t);
  }, [input]);

  const params = useMemo(() => ({
    page, per_page: per, q: q || undefined, sort_by: sort.by || undefined, sort_dir: sort.by ? sort.dir : undefined, ...filters,
  }), [page, per, q, sort, filters]);

  return {
    params, page, perPage: per, sortBy: sort.by, sortDir: sort.dir, input, setInput, filters,
    setPage, setPerPage: (n) => { setPer(n); setPage(1); },
    setSort: (by, dir) => { setSort({ by, dir }); setPage(1); },
    setFilter: (k, v) => { setFilters((f) => ({ ...f, [k]: v || undefined })); setPage(1); },
  };
}
