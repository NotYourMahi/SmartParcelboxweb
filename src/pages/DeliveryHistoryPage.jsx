import React, { useMemo, useState } from 'react';
import { HistoryIcon, SearchIcon } from '../components/Icons';
import { formatEventTitle, formatTimestamp } from '../utils/formatters';

const FILTERS = [
  { id: 'all', label: 'All Events' },
  { id: 'success', label: 'Successful' },
  { id: 'failed', label: 'Failed Attempts' },
  { id: 'info', label: 'OTP & System' },
];

export default function DeliveryHistoryPage({ history }) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return history.filter((item) => {
      if (filter !== 'all' && item.result !== filter) return false;
      if (!q) return true;
      const title = formatEventTitle(item.event).toLowerCase();
      const details = (item.details || '').toLowerCase();
      const door = (item.door_state || '').toLowerCase();
      return title.includes(q) || details.includes(q) || door.includes(q);
    });
  }, [history, search, filter]);

  return (
    <div className="card">
      <div className="card-header">
        <div>
          <h2 className="card-title" style={{ fontSize: 18 }}>
            Delivery & Access Activity History
          </h2>
          <p className="card-subtitle">
            Complete record of OTP verifications, failed keypad attempts, and solenoid lock events.
          </p>
        </div>
        <span className="badge badge-neutral tabular">{filtered.length} records</span>
      </div>

      <div className="table-toolbar">
        <div className="search-box">
          <SearchIcon size={16} />
          <input
            type="search"
            className="form-input"
            placeholder="Search activity, details, or lock state..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search delivery history"
          />
        </div>

        <div className="filter-pills" role="group" aria-label="Filter history events">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              className={`filter-pill ${filter === f.id ? 'active' : ''}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state">
          <HistoryIcon size={30} />
          <strong>No matching activity records</strong>
          <span>
            {history.length === 0
              ? 'Events will appear automatically as OTPs are generated or entered on the parcel box keypad.'
              : 'Try clearing your search or switching the filter.'}
          </span>
        </div>
      ) : (
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date & Time</th>
                <th>Activity Type</th>
                <th>Result</th>
                <th>Door Status</th>
                <th>Details</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((item) => (
                <tr key={item.id}>
                  <td className="tabular" style={{ whiteSpace: 'nowrap' }}>
                    {formatTimestamp(item.timestamp)}
                  </td>
                  <td style={{ fontWeight: 600 }}>{formatEventTitle(item.event)}</td>
                  <td>
                    <span
                      className={`badge ${
                        item.result === 'success'
                          ? 'badge-success'
                          : item.result === 'failed'
                            ? 'badge-danger'
                            : 'badge-neutral'
                      }`}
                    >
                      {item.result === 'success'
                        ? 'Success'
                        : item.result === 'failed'
                          ? 'Failed'
                          : 'Info'}
                    </span>
                  </td>
                  <td>
                    <span className={`badge ${item.door_state === 'unlocked' ? 'badge-warning' : 'badge-neutral'}`}>
                      {item.door_state === 'unlocked' ? 'Unlocked' : 'Locked'}
                    </span>
                  </td>
                  <td style={{ color: 'var(--text-secondary)' }}>{item.details || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
