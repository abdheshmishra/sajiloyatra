import { useEffect, useState } from 'react';
import { api } from '../../api/client';
import { ErrorBox, PageLoader } from '../../components/Feedback';
import Icon from '../../components/Icon';
import { useApi } from '../../hooks/useApi';
import { formatTimestamp } from '../../utils/format';

export default function AdminUsers() {
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(1);

  useEffect(() => {
    const t = setTimeout(() => { setQuery(search); setPage(1); }, 300);
    return () => clearTimeout(t);
  }, [search]);

  const { data, loading, error, reload } = useApi(() => api.admin.users({ search: query, page, pageSize: 20 }), [query, page]);
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1;

  return (
    <>
      <div className="page-head">
        <div><h1>Customers</h1><p className="muted">{data?.total ?? 0} accounts</p></div>
      </div>
      <div className="toolbar">
        <div className="input-icon grow">
          <Icon name="search" size={18} />
          <input placeholder="Search name, phone or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search customers" />
        </div>
      </div>
      <ErrorBox error={error} onRetry={reload} />
      <div className="table-wrap card flush">
        <table className="table">
          <thead><tr><th>Name</th><th>Phone</th><th>Email</th><th>Role</th><th>Bookings</th><th>Joined</th><th>Last login</th></tr></thead>
          <tbody>
            {loading && <tr><td colSpan={7}><PageLoader /></td></tr>}
            {!loading && data?.items.map((u) => (
              <tr key={u.id}>
                {/* A new customer has no name until they finish the last login step. */}
                <td>{u.fullName ? <strong>{u.fullName}</strong> : <span className="muted">(no name yet)</span>}</td>
                <td>{u.phone}</td>
                <td>{u.email ?? <span className="muted">-</span>}</td>
                <td><span className={`badge ${u.role === 'Admin' ? 'badge-info' : 'badge-muted'}`}>{u.role}</span></td>
                <td>{u.bookings}</td>
                <td className="small muted">{formatTimestamp(u.createdAt)}</td>
                <td className="small muted">{u.lastLoginAt ? formatTimestamp(u.lastLoginAt) : 'Never'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <div className="pager">
          <button className="btn btn-outline btn-sm" disabled={page <= 1} onClick={() => setPage(page - 1)}><Icon name="chevron-left" size={16} /> Previous</button>
          <span>Page {page} of {pages}</span>
          <button className="btn btn-outline btn-sm" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next <Icon name="chevron-right" size={16} /></button>
        </div>
      )}
    </>
  );
}
