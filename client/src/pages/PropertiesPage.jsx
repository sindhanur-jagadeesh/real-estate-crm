import ResourceManager from '../components/ResourceManager.jsx';
import StatusBadge from '../components/StatusBadge.jsx';
import { propertiesApi } from '../api/properties.js';

const inr = (v) => `₹${Number(v).toLocaleString('en-IN')}`;

const columns = [
  { field: 'title', label: 'Property', render: (r) => <strong className="font-semibold text-slate-100">{r.title}</strong> },
  { field: 'type', label: 'Type' },
  { field: 'purpose', label: 'Purpose' },
  { field: 'price', label: 'Price', render: (r) => inr(r.price) },
  { field: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status} /> },
  { field: 'address.city', label: 'City' },
  { field: 'beds', label: 'Beds' }
];

const fields = [
  { name: 'title', label: 'Title', type: 'text', required: true, full: true },
  { name: 'description', label: 'Description', type: 'textarea', full: true },
  {
    name: 'type',
    label: 'Type',
    type: 'select',
    options: [
      { value: 'Apartment', label: 'Apartment' },
      { value: 'Villa', label: 'Villa' },
      { value: 'Office', label: 'Office' },
      { value: 'Land', label: 'Land' },
      { value: 'Other', label: 'Other' }
    ]
  },
  {
    name: 'purpose',
    label: 'Purpose',
    type: 'select',
    options: [
      { value: 'Sale', label: 'Sale' },
      { value: 'Rent', label: 'Rent' }
    ]
  },
  { name: 'price', label: 'Price (₹)', type: 'number', required: true },
  {
    name: 'status',
    label: 'Status',
    type: 'select',
    options: [
      { value: 'Available', label: 'Available', default: true },
      { value: 'Pending', label: 'Pending' },
      { value: 'Sold', label: 'Sold' },
      { value: 'Leased', label: 'Leased' }
    ]
  },
  { name: 'address.street', label: 'Street', type: 'text' },
  { name: 'address.city', label: 'City', type: 'text', required: true },
  { name: 'address.state', label: 'State', type: 'text' },
  { name: 'address.zip', label: 'PIN code', type: 'text' },
  { name: 'beds', label: 'Bedrooms', type: 'number' },
  { name: 'baths', label: 'Bathrooms', type: 'number' },
  { name: 'area', label: 'Area (sqft)', type: 'number' }
];

const filters = [
  {
    name: 'status',
    label: 'Status',
    options: [
      { value: 'Available', label: 'Available' },
      { value: 'Pending', label: 'Pending' },
      { value: 'Sold', label: 'Sold' },
      { value: 'Leased', label: 'Leased' }
    ]
  },
  {
    name: 'purpose',
    label: 'Purpose',
    options: [
      { value: 'Sale', label: 'Sale' },
      { value: 'Rent', label: 'Rent' }
    ]
  },
  {
    name: 'type',
    label: 'Type',
    options: [
      { value: 'Apartment', label: 'Apartment' },
      { value: 'Villa', label: 'Villa' },
      { value: 'Office', label: 'Office' },
      { value: 'Land', label: 'Land' }
    ]
  }
];

export default function PropertiesPage({ editable }) {
  return (
    <ResourceManager
      title="Properties"
      resource="property"
      api={propertiesApi}
      columns={columns}
      fields={fields}
      filters={filters}
      editable={editable}
      createLink="/properties/new"
    />
  );
}
