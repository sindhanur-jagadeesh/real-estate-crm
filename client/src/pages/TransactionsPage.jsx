import ResourceManager from '../components/ResourceManager.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { transactionsApi } from '../api/transactions.js';
import { leadsApi } from '../api/leads.js';
import { propertiesApi } from '../api/properties.js';

const inr = (v) => `₹${Number(v).toLocaleString('en-IN')}`;
const shortDate = (d) => (d ? String(d).slice(0, 10) : '—');

const columns = [
  { field: 'type', label: 'Type', render: (r) => <strong className="font-semibold text-slate-100">{r.type}</strong> },
  { field: 'property', label: 'Property' },
  { field: 'amount', label: 'Amount', render: (r) => inr(r.amount) },
  { field: 'date', label: 'Date', render: (r) => shortDate(r.date) },
  { field: 'method', label: 'Method' },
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
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    options: [
      { value: 'Sale', label: 'Sale' },
      { value: 'Lease', label: 'Lease' },
      { value: 'Rent Payment', label: 'Rent Payment' },
      { value: 'Commission', label: 'Commission' },
      { value: 'Other', label: 'Other' }
    ],
    required: true
  },
  { name: 'amount', label: 'Amount (₹)', type: 'number', required: true },
  { name: 'date', label: 'Date', type: 'date' },
  {
    name: 'method',
    label: 'Method',
    type: 'select',
    options: [
      { value: 'Cash', label: 'Cash' },
      { value: 'Bank Transfer', label: 'Bank Transfer', default: true },
      { value: 'Cheque', label: 'Cheque' },
      { value: 'UPI', label: 'UPI' },
      { value: 'Other', label: 'Other' }
    ]
  },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'Pending', label: 'Pending', default: true },
      { value: 'Completed', label: 'Completed' },
      { value: 'Cancelled', label: 'Cancelled' }
    ]
  }
];

const filters = [
  {
    name: 'status',
    label: 'Status',
    options: [
      { value: 'Pending', label: 'Pending' },
      { value: 'Completed', label: 'Completed' },
      { value: 'Cancelled', label: 'Cancelled' }
    ]
  },
  {
    name: 'type',
    label: 'Type',
    options: [
      { value: 'Sale', label: 'Sale' },
      { value: 'Lease', label: 'Lease' },
      { value: 'Rent Payment', label: 'Rent Payment' },
      { value: 'Commission', label: 'Commission' }
    ]
  }
];

export default function TransactionsPage({ editable }) {
  return (
    <ResourceManager
      title="Transactions"
      resource="transaction"
      api={transactionsApi}
      columns={columns}
      fields={fields}
      filters={filters}
      editable={editable}
    />
  );
}
