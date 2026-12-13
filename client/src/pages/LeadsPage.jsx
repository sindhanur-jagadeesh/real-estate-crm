import { useCallback, useState } from 'react';
import ResourceManager from '../components/ResourceManager.jsx';
import { leadsApi } from '../api/leads.js';
import { propertiesApi } from '../api/properties.js';

const Badge = ({ value }) => <span className={`badge badge-${value.toLowerCase()}`}>{value}</span>;

const columns = [
  { field: 'name', label: 'Name', render: (r) => <strong>{r.name}</strong> },
  { field: 'email', label: 'Email' },
  { field: 'phone', label: 'Phone' },
  { field: 'source', label: 'Source' },
  { field: 'status', label: 'Status', render: (r) => <Badge value={r.status} /> },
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

  const handleAccept = useCallback(
    async (lead) => {
      if (!window.confirm(`Accept lead ${lead.name}? This will create a lease and transaction.`)) {
        return;
      }
      try {
        await leadsApi.accept(lead._id);
        setMsg(`${lead.name} accepted — lease & transaction created.`);
        setRefresh((n) => n + 1);
      } catch (err) {
        setMsg(err.message);
      }
    },
    []
  );

  const rowActions = useCallback(
    (row) => {
      if (row.status === 'Accepted') return null;
      return (
        <button
          type="button"
          className="btn btn-accept btn-sm"
          onClick={() => handleAccept(row)}
        >
          Accept
        </button>
      );
    },
    [handleAccept]
  );

  return (
    <>
      {msg && <div className="banner banner-info">{msg}</div>}
      <ResourceManager
        title="Leads"
        api={leadsApi}
        columns={columns}
        fields={fields}
        filters={filters}
        editable={editable}
        rowActions={rowActions}
        refreshTrigger={refresh}
      />
    </>
  );
}
