import ResourceManager from '../components/ResourceManager.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { leasesApi } from '../api/leases.js';
import { leadsApi } from '../api/leads.js';
import { propertiesApi } from '../api/properties.js';

const inr = (v) => `₹${Number(v).toLocaleString('en-IN')}`;
const shortDate = (d) => (d ? String(d).slice(0, 10) : '—');

const columns = [
  { field: 'tenantName', label: 'Tenant', render: (r) => <strong className="font-semibold text-slate-100">{r.tenantName}</strong> },
  { field: 'property', label: 'Property' },
  { field: 'monthlyRent', label: 'Rent / month', render: (r) => inr(r.monthlyRent) },
  { field: 'startDate', label: 'Start', render: (r) => shortDate(r.startDate) },
  { field: 'endDate', label: 'End', render: (r) => shortDate(r.endDate) },
  { field: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> }
];

const fields = [
  {
    name: 'lead',
    label: 'Lead',
    type: 'select',
    optionsFrom: { api: leadsApi, labelKey: 'name' },
    required: true
  },
  {
    name: 'property',
    label: 'Property',
    type: 'select',
    optionsFrom: { api: propertiesApi, labelKey: 'title' },
    required: true
  },
  { name: 'tenantName', label: 'Tenant name', type: 'text', required: true },
  { name: 'tenantPhone', label: 'Tenant phone', type: 'text' },
  { name: 'startDate', label: 'Start date', type: 'date', required: true },
  { name: 'endDate', label: 'End date', type: 'date', required: true },
  { name: 'monthlyRent', label: 'Monthly rent (₹)', type: 'number', required: true },
  { name: 'deposit', label: 'Deposit (₹)', type: 'number' },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'Active', label: 'Active', default: true },
      { value: 'Expired', label: 'Expired' },
      { value: 'Terminated', label: 'Terminated' }
    ]
  }
];

const filters = [
  {
    name: 'status',
    label: 'Status',
    options: [
      { value: 'Active', label: 'Active' },
      { value: 'Expired', label: 'Expired' },
      { value: 'Terminated', label: 'Terminated' }
    ]
  }
];

export default function LeasesPage({ editable }) {
  return (
    <ResourceManager
      title="Leases"
      resource="lease"
      api={leasesApi}
      columns={columns}
      fields={fields}
      filters={filters}
      editable={editable}
    />
  );
}
