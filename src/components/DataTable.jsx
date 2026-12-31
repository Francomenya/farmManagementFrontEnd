import { Table, TableBody, TableCell, TableContainer, TableHead, TablePagination, TableRow, TableSortLabel, Skeleton } from '@mui/material';
import { EmptyState } from './common';

// Server-side paginated table. columns: [{key,label,render?,sortable?,align?}]
export default function DataTable({ columns, rows = [], loading, meta, page = 1, perPage = 20, onPage, onPerPage, sortBy, sortDir = 'asc', onSort, rowKey = 'id', onRowClick, emptyTitle }) {
  return (
    <>
      <TableContainer className="table-scroll">
        <Table size="small">
          <TableHead>
            <TableRow>
              {columns.map((c) => (
                <TableCell key={c.key} align={c.align} sortDirection={sortBy === c.key ? sortDir : false}>
                  {c.sortable && onSort
                    ? <TableSortLabel active={sortBy === c.key} direction={sortBy === c.key ? sortDir : 'asc'} onClick={() => onSort(c.key, sortBy === c.key && sortDir === 'asc' ? 'desc' : 'asc')}>{c.label}</TableSortLabel>
                    : c.label}
                </TableCell>
              ))}
            </TableRow>
          </TableHead>
          <TableBody>
            {loading
              ? Array.from({ length: 5 }).map((_, i) => (
                <TableRow key={i}>{columns.map((c) => <TableCell key={c.key}><Skeleton /></TableCell>)}</TableRow>))
              : rows.map((r, i) => (
                <TableRow key={r[rowKey] ?? i} hover={!!onRowClick} onClick={onRowClick ? () => onRowClick(r) : undefined} sx={onRowClick ? { cursor: 'pointer' } : undefined}>
                  {columns.map((c) => <TableCell key={c.key} align={c.align}>{c.render ? c.render(r) : (r[c.key] ?? '—')}</TableCell>)}
                </TableRow>))}
          </TableBody>
        </Table>
      </TableContainer>
      {!loading && rows.length === 0 && <EmptyState title={emptyTitle || 'No records found'} compact />}
      {meta && (
        <TablePagination component="div" count={meta.total ?? 0} page={Math.max(0, page - 1)} rowsPerPage={perPage}
          rowsPerPageOptions={[10, 20, 50, 100]}
          onPageChange={(_, p) => onPage?.(p + 1)} onRowsPerPageChange={(e) => onPerPage?.(Number(e.target.value))} />
      )}
    </>
  );
}
