import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { propertiesApi } from '../api/properties.js';
import useLocalDraft from '../hooks/useLocalDraft.js';
import { propertyFormSchema, STEP_SCHEMAS } from '../schemas/propertySchema.js';

const STEPS = [
  { id: 0, label: 'Basics' },
  { id: 1, label: 'Pricing' },
  { id: 2, label: 'Location' },
  { id: 3, label: 'Details' },
  { id: 4, label: 'Review' }
];

const PROPERTY_TYPES = ['Apartment', 'Villa', 'Office', 'Land', 'Other'];
const PURPOSES = ['Sale', 'Rent'];
const STATUSES = ['Available', 'Pending', 'Sold', 'Leased'];

const EMPTY_FORM = {
  title: '',
  description: '',
  type: 'Apartment',
  purpose: 'Sale',
  price: '',
  status: 'Available',
  street: '',
  city: '',
  state: '',
  zip: '',
  beds: '',
  baths: '',
  area: '',
  amenities: ''
};

/** Normalise the flat wizard form into the nested API payload. */
function toPayload(data) {
  const amenities = (data.amenities || '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);

  const toNum = (v) => (v === '' || v == null ? undefined : Number(v));

  return {
    title: data.title,
    description: data.description || undefined,
    type: data.type,
    purpose: data.purpose,
    price: toNum(data.price),
    status: data.status,
    address: {
      street: data.street || undefined,
      city: data.city,
      state: data.state || undefined,
      zip: data.zip || undefined
    },
    beds: toNum(data.beds),
    baths: toNum(data.baths),
    area: toNum(data.area),
    amenities
  };
}

const inr = (v) => (v === '' || v == null ? '—' : `₹${Number(v).toLocaleString('en-IN')}`);

export default function PropertyWizard() {
  const navigate = useNavigate();
  const { draft, save, clear } = useLocalDraft();

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [ready, setReady] = useState(false);
  const [showResumeBanner, setShowResumeBanner] = useState(false);
  const [restoredAt, setRestoredAt] = useState(null);

  // Restore a saved draft on mount (if present).
  useEffect(() => {
    if (draft && draft.data) {
      setForm({ ...EMPTY_FORM, ...draft.data });
      if (typeof draft.step === 'number') {
        const clamped = Math.max(0, Math.min(draft.step, STEPS.length - 1));
        setStep(clamped);
      }
      setRestoredAt(draft.updatedAt || Date.now());
      setShowResumeBanner(true);
    }
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const setField = (name, value) => {
    setForm((prev) => {
      const next = { ...prev, [name]: value };
      save(next, step);
      return next;
    });
    if (errors[name]) {
      setErrors((prev) => {
        const copy = { ...prev };
        delete copy[name];
        return copy;
      });
    }
  };

  const validateStep = (idx) => {
    const schema = STEP_SCHEMAS[idx];
    if (!schema) return true;
    const result = schema.safeParse(form);
    if (result.success) {
      setErrors({});
      return true;
    }
    const next = {};
    for (const [k, issue] of Object.entries(result.error.flatten().fieldErrors)) {
      next[k] = issue?.[0] || 'Invalid';
    }
    setErrors(next);
    return false;
  };

  const goNext = () => {
    if (!validateStep(step)) return;
    const nextStep = Math.min(step + 1, STEPS.length - 1);
    save(form, nextStep);
    setStep(nextStep);
    setErrors({});
  };

  const goBack = () => {
    const prevStep = Math.max(step - 1, 0);
    save(form, prevStep);
    setStep(prevStep);
    setErrors({});
  };

  const discardDraft = () => {
    clear();
    setForm({ ...EMPTY_FORM });
    setStep(0);
    setErrors({});
    setShowResumeBanner(false);
    setRestoredAt(null);
  };

  const submit = async () => {
    const flatResult = propertyFormSchema.safeParse(form);
    if (!flatResult.success) {
      setSubmitError('Please fix the highlighted fields before publishing.');
      const next = {};
      for (const [k, issue] of Object.entries(flatResult.error.flatten().fieldErrors)) {
        next[k] = issue?.[0] || 'Invalid';
      }
      setErrors(next);
      return;
    }
    setSubmitting(true);
    setSubmitError('');
    try {
      await propertiesApi.create(toPayload(form));
      clear();
      navigate('/properties', { state: { toast: 'Property published 🎉' } });
    } catch (err) {
      setSubmitError(err.message || 'Could not publish the property.');
    } finally {
      setSubmitting(false);
    }
  };

  const fieldClass = (name) =>
    `w-full rounded-lg border bg-slate-950 px-3.5 py-2 text-sm text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-1 ${
      errors[name]
        ? 'border-rose-400 focus:border-rose-400 focus:ring-rose-400'
        : 'border-slate-700 focus:border-sky-400 focus:ring-sky-400'
    }`;

  const errMsg = (name) =>
    errors[name] ? <span className="text-xs font-medium text-rose-400">{errors[name]}</span> : null;

  const stepContent = useMemo(() => {
    switch (step) {
      case 0:
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400 sm:col-span-2">
              <span>Title *</span>
              <input
                className={fieldClass('title')}
                value={form.title}
                onChange={(e) => setField('title', e.target.value)}
                placeholder="e.g. 2BHK in HSR Layout"
              />
              {errMsg('title')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400 sm:col-span-2">
              <span>Description</span>
              <textarea
                className={fieldClass('description')}
                value={form.description}
                onChange={(e) => setField('description', e.target.value)}
                rows={3}
                placeholder="A short description of the property…"
              />
              {errMsg('description')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Type *</span>
              <select
                className={fieldClass('type')}
                value={form.type}
                onChange={(e) => setField('type', e.target.value)}
              >
                {PROPERTY_TYPES.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              {errMsg('type')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Purpose *</span>
              <select
                className={fieldClass('purpose')}
                value={form.purpose}
                onChange={(e) => setField('purpose', e.target.value)}
              >
                {PURPOSES.map((p) => (
                  <option key={p} value={p}>{p}</option>
                ))}
              </select>
              {errMsg('purpose')}
            </label>
          </div>
        );

      case 1:
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>{form.purpose === 'Rent' ? 'Monthly Rent (₹) *' : 'Price (₹) *'}</span>
              <input
                className={fieldClass('price')}
                type="number"
                min="0"
                step="any"
                value={form.price}
                onChange={(e) => setField('price', e.target.value)}
                placeholder="0"
              />
              {errMsg('price')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Status *</span>
              <select
                className={fieldClass('status')}
                value={form.status}
                onChange={(e) => setField('status', e.target.value)}
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {errMsg('status')}
            </label>
          </div>
        );

      case 2:
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Street</span>
              <input
                className={fieldClass('street')}
                value={form.street}
                onChange={(e) => setField('street', e.target.value)}
                placeholder="123, Main Road"
              />
              {errMsg('street')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>City *</span>
              <input
                className={fieldClass('city')}
                value={form.city}
                onChange={(e) => setField('city', e.target.value)}
                placeholder="Bengaluru"
              />
              {errMsg('city')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>State</span>
              <input
                className={fieldClass('state')}
                value={form.state}
                onChange={(e) => setField('state', e.target.value)}
                placeholder="Karnataka"
              />
              {errMsg('state')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>PIN code</span>
              <input
                className={fieldClass('zip')}
                value={form.zip}
                onChange={(e) => setField('zip', e.target.value)}
                placeholder="560102"
              />
              {errMsg('zip')}
            </label>
          </div>
        );

      case 3:
        return (
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Bedrooms</span>
              <input
                className={fieldClass('beds')}
                type="number"
                min="0"
                value={form.beds}
                onChange={(e) => setField('beds', e.target.value)}
                placeholder="2"
              />
              {errMsg('beds')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Bathrooms</span>
              <input
                className={fieldClass('baths')}
                type="number"
                min="0"
                value={form.baths}
                onChange={(e) => setField('baths', e.target.value)}
                placeholder="2"
              />
              {errMsg('baths')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400">
              <span>Area (sqft)</span>
              <input
                className={fieldClass('area')}
                type="number"
                min="0"
                value={form.area}
                onChange={(e) => setField('area', e.target.value)}
                placeholder="1200"
              />
              {errMsg('area')}
            </label>
            <label className="flex flex-col gap-1.5 text-xs font-medium text-slate-400 sm:col-span-2">
              <span>Amenities (comma separated)</span>
              <input
                className={fieldClass('amenities')}
                value={form.amenities}
                onChange={(e) => setField('amenities', e.target.value)}
                placeholder="Lift, Gym, Parking, Balcony"
              />
              {errMsg('amenities')}
            </label>
          </div>
        );

      case 4:
        return (
          <div className="space-y-4">
            <div className="grid gap-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 sm:grid-cols-2">
              {[
                ['Title', form.title || '—'],
                ['Type', form.type],
                ['Purpose', form.purpose],
                ['Price', inr(form.price)],
                ['Status', form.status],
                ['City', form.city || '—'],
                ['Beds', form.beds || '—'],
                ['Baths', form.baths || '—'],
                ['Area', form.area ? `${form.area} sqft` : '—'],
                ['Amenities', form.amenities || '—'],
                ['Description', form.description || '—']
              ].map(([label, val]) => (
                <div key={label} className={label === 'Description' ? 'sm:col-span-2' : ''}>
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    {label}
                  </span>
                  <strong className="mt-0.5 block break-words text-sm font-medium text-slate-100">
                    {val}
                  </strong>
                </div>
              ))}
            </div>
            {submitError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-300">
                {submitError}
              </div>
            )}
          </div>
        );

      default:
        return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, form, errors, submitError]);

  if (!ready) return null;

  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
      {/* Stepper */}
      <ol className="mb-6 flex flex-wrap gap-x-6 gap-y-3 border-b border-slate-800 pb-5">
        {STEPS.map((s) => {
          const isActive = s.id === step;
          const isDone = s.id < step;
          return (
            <li
              key={s.id}
              className={`flex items-center gap-2 text-sm font-medium ${
                isActive ? 'text-sky-400' : isDone ? 'text-emerald-400' : 'text-slate-500'
              }`}
            >
              <span
                className={`inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${
                  isActive
                    ? 'bg-sky-400 text-slate-950'
                    : isDone
                    ? 'bg-emerald-500/20 text-emerald-400'
                    : 'bg-slate-800 text-slate-400'
                }`}
              >
                {isDone ? '✓' : s.id + 1}
              </span>
              <span>{s.label}</span>
            </li>
          );
        })}
      </ol>

      {showResumeBanner && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/35 bg-sky-400/10 px-4 py-3 text-sm text-slate-200">
          <span>
            Draft restored from{' '}
            <strong>{new Date(restoredAt).toLocaleString()}</strong> (step {step + 1} of{' '}
            {STEPS.length}).
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setShowResumeBanner(false)}
              className="rounded-md bg-sky-400 px-3 py-1 text-xs font-semibold text-slate-950 transition hover:bg-sky-300"
            >
              Keep editing
            </button>
            <button
              type="button"
              onClick={discardDraft}
              className="rounded-md border border-rose-500/40 px-3 py-1 text-xs font-medium text-rose-300 transition hover:bg-rose-500/15"
            >
              Discard draft
            </button>
          </div>
        </div>
      )}

      <div>
        {stepContent}

        <div className="mt-6 flex items-center justify-between border-t border-slate-800 pt-5">
          {step > 0 ? (
            <button
              type="button"
              onClick={goBack}
              className="rounded-lg border border-slate-700 px-4 py-2 text-sm font-medium text-slate-300 transition hover:border-sky-400 hover:text-sky-300"
            >
              ← Back
            </button>
          ) : (
            <span />
          )}
          {step < STEPS.length - 1 ? (
            <button
              type="button"
              onClick={goNext}
              className="rounded-lg bg-sky-400 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-sky-300"
            >
              Next →
            </button>
          ) : (
            <button
              type="button"
              onClick={submit}
              disabled={submitting}
              className="rounded-lg bg-emerald-500 px-5 py-2 text-sm font-semibold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-60"
            >
              {submitting ? 'Publishing…' : 'Publish property'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
