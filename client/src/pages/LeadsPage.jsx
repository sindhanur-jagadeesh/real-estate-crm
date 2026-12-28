import { useCallback, useState } from 'react';
import ResourceManager from '../components/ResourceManager.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { leadsApi } from '../api/leads.js';
import { propertiesApi } from '../api/properties.js';

const columns = [
  { field: 'name', label: 'Name', render: (r) => <strong className="font-semibold text-slate-100">{r.name}</strong> },
  { field: 'email', label: 'Email' },
  { field: 'phone', label: 'Phone' },
  { field: 'source', label: 'Source' },
  { field: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  { field: 'propertyOfInterest', label: 'Interested in' }
];

const fields = [
  { name: 'name', label: 'Name', type: 'text', required: true },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'text' },
  {
    name: 'source',
    label: 'Source',
    type: 'select',
    options: [
      { value: 'Website', label: 'Website' },
      { value: 'Referral', label: 'Referral' },
      { value: 'Walk-in', label: 'Walk-in' },
      { value: 'Social Media', label: 'Social Media' },
      { value: 'Other', label: 'Other' }
    ]
  },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'New', label: 'New', default: true },
      { value: 'Contacted', label: 'Contacted' },
      { value: 'Qualified', label: 'Qualified' },
      { value: 'Accepted', label: 'Accepted' },
      { value: 'Rejected', label: 'Rejected' },
      { value: 'Closed', label: 'Closed' }
    ]
  },
  {
    name: 'propertyOfInterest',
    label: 'Interested in',
    type: 'select',
    optionsFrom: { api: propertiesApi, labelKey: 'title' }
  },
  { name: 'notes', label: 'Notes', type: 'textarea', full: true }
];

const filters = [
  {
    name: 'status',
    label: 'Status',
    options: [
      { value: 'New', label: 'New' },
      { value: 'Contacted', label: 'Contacted' },
      { value: 'Qualified', label: 'Qualified' },
      { value: 'Accepted', label: 'Accepted' },
      { value: 'Rejected', label: 'Rejected' },
      { value: 'Closed', label: 'Closed' }
    ]
  },
  {
    name: 'source',
    label: 'Source',
    options: [
      { value: 'Website', label: 'Website' },
      { value: 'Referral', label: 'Referral' },
      { value: 'Walk-in', label: 'Walk-in' },
      { value: 'Social Media', label: 'Social Media' }
    ]
  }
];

export default function LeadsPage({ editable }) {
  const [refresh, setRefresh] = useState(0);
  const [msg, setMsg] = useState('');
  const [isError, setIsError] = useState(false);

  const handleAccept = useCallback(async (lead) => {
    if (!window.confirm(`Accept lead ${lead.name}? This will create a lease and transaction.`)) {
      return;
    }
    setIsError(false);
    try {
      await leadsApi.accept(lead._id);
      setMsg(`${lead.name} accepted — lease & transaction created.`);
      setRefresh((n) => n + 1);
    } catch (err) {
      setIsError(true);
      setMsg(err.message);
    }
  }, []);

  const rowActions = useCallback(
    (row) => {
      if (row.status === 'Accepted') return null;
      return (
        <button
          type="button"
          onClick={() => handleAccept(row)}
          className="rounded-md bg-emerald-500 px-2.5 py-1 text-xs font-semibold text-slate-950 transition hover:bg-emerald-400"
        >
          Accept
        </button>
      );
    },
    [handleAccept]
  );

  return (
    <div className="space-y-4">
      {msg && (
        <div
          className={`rounded-lg border px-4 py-3 text-sm ${
            isError
              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
              : 'border-sky-400/40 bg-sky-400/10 text-sky-200'
          }`}
        >
          {msg}
        </div>
      )}
      <ResourceManager
        title="Leads"
        resource="lead"
        api={leadsApi}
        columns={columns}
        fields={fields}
        filters={filters}
        editable={editable}
        rowActions={rowActions}
        refreshTrigger={refresh}
      />
    </div>
  );
}
