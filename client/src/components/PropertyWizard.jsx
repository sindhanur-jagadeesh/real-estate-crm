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
  const { draft, save, clear, hasDraft } = useLocalDraft();

  const [form, setForm] = useState({ ...EMPTY_FORM });
  const [step, setStep] = useState(0);
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [ready, setReady] = useState(false);

  // Restore a saved draft on mount (if present).
  useEffect(() => {
    if (draft && draft.data) {
      setForm((current) => ({ ...EMPTY_FORM, ...draft.data }));
      if (typeof draft.step === 'number') setStep(draft.step);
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
  };

  const validateStep = (idx) => {
    const result = STEP_SCHEMAS[idx].safeParse(form);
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

  const next = () => {
    save(form, step);
    if (!validateStep(step)) return;
    setStep((s) => Math.min(s + 1, STEPS.length - 1));
    setErrors({});
  };

  const back = () => {
    save(form, step);
    setStep((s) => Math.max(s - 1, 0));
    setErrors({});
  };

  const discardDraft = () => {
    clear();
    setForm({ ...EMPTY_FORM });
    setStep(0);
    setErrors({});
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

  const fieldClass = (name) => `field-input ${errors[name] ? 'field-input-invalid' : ''}`;
  const errMsg = (name) => (errors[name] ? <span className="field-error">{errors[name]}</span> : null);

  const stepContent = useMemo(() => {
    switch (step) {
      case 0:
        return (
          <div className="wizard-fields">
            <label className="field field-full">
              <span className="field-label">Title *</span>
              <input className={fieldClass('title')} value={form.title} onChange={(e) => setField('title', e.target.value)} placeholder="e.g. 2BHK in HSR Layout" />
              {errMsg('title')}
            </label>
            <label className="field field-full">
              <span className="field-label">Description</span>
              <textarea className="field-input" value={form.description} onChange={(e) => setField('description', e.target.value)} rows={3} placeholder="A short description of the property…" />
              {errMsg('description')}
            </label>
            <label className="field">
              <span className="field-label">Type *</span>
              <select className="field-input" value={form.type} onChange={(e) => setField('type', e.target.value)}>
                {PROPERTY_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              {errMsg('type')}
            </label>
            <label className="field">
              <span className="field-label">Purpose *</span>
              <select className="field-input" value={form.purpose} onChange={(e) => setField('purpose', e.target.value)}>
                {PURPOSES.map((p) => <option key={p} value={p}>{p}</option>)}
              </select>
              {errMsg('purpose')}
            </label>
          </div>
        );

      case 1:
        return (
          <div className="wizard-fields">
            <label className="field">
              <span className="field-label">Price (₹) *</span>
              <input className={fieldClass('price')} type="number" min="0" step="any" value={form.price} onChange={(e) => setField('price', e.target.value)} placeholder="0" />
              {errMsg('price')}
            </label>
            <label className="field">
              <span className="field-label">Status *</span>
              <select className="field-input" value={form.status} onChange={(e) => setField('status', e.target.value)}>
                {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
              {errMsg('status')}
            </label>
          </div>
        );

      case 2:
        return (
          <div className="wizard-fields">
            <label className="field">
              <span className="field-label">Street</span>
              <input className="field-input" value={form.street} onChange={(e) => setField('street', e.target.value)} placeholder="123, Main Road" />
              {errMsg('street')}
            </label>
            <label className="field">
              <span className="field-label">City *</span>
              <input className={fieldClass('city')} value={form.city} onChange={(e) => setField('city', e.target.value)} placeholder="Bengaluru" />
              {errMsg('city')}
            </label>
            <label className="field">
              <span className="field-label">State</span>
              <input className="field-input" value={form.state} onChange={(e) => setField('state', e.target.value)} placeholder="Karnataka" />
              {errMsg('state')}
            </label>
            <label className="field">
              <span className="field-label">PIN code</span>
              <input className="field-input" value={form.zip} onChange={(e) => setField('zip', e.target.value)} placeholder="560102" />
              {errMsg('zip')}
            </label>
          </div>
        );

      case 3:
        return (
          <div className="wizard-fields">
            <label className="field">
              <span className="field-label">Bedrooms</span>
              <input className="field-input" type="number" min="0" value={form.beds} onChange={(e) => setField('beds', e.target.value)} placeholder="2" />
              {errMsg('beds')}
            </label>
            <label className="field">
              <span className="field-label">Bathrooms</span>
              <input className="field-input" type="number" min="0" value={form.baths} onChange={(e) => setField('baths', e.target.value)} placeholder="2" />
              {errMsg('baths')}
            </label>
            <label className="field">
              <span className="field-label">Area (sqft)</span>
              <input className="field-input" type="number" min="0" value={form.area} onChange={(e) => setField('area', e.target.value)} placeholder="1200" />
              {errMsg('area')}
            </label>
            <label className="field field-full">
              <span className="field-label">Amenities (comma separated)</span>
              <input className="field-input" value={form.amenities} onChange={(e) => setField('amenities', e.target.value)} placeholder="Lift, Gym, Parking, Balcony" />
              {errMsg('amenities')}
            </label>
          </div>
        );

      case 4:
        return (
          <div className="wizard-review">
            <div className="review-grid">
              <div><span>Title</span><strong>{form.title || '—'}</strong></div>
              <div><span>Type</span><strong>{form.type}</strong></div>
              <div><span>Purpose</span><strong>{form.purpose}</strong></div>
              <div><span>Price</span><strong>{inr(form.price)}</strong></div>
              <div><span>Status</span><strong>{form.status}</strong></div>
              <div><span>City</span><strong>{form.city || '—'}</strong></div>
              <div><span>Beds</span><strong>{form.beds || '—'}</strong></div>
              <div><span>Baths</span><strong>{form.baths || '—'}</strong></div>
              <div><span>Area</span><strong>{form.area ? `${form.area} sqft` : '—'}</strong></div>
              <div><span>Description</span><strong>{form.description || '—'}</strong></div>
            </div>
            {submitError && <div className="banner banner-error">{submitError}</div>}
          </div>
        );

      default:
        return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step, form, errors, submitError]);

  if (!ready) return null;

  return (
    <div className="wizard">
      {/* Stepper */}
      <ol className="stepper">
        {STEPS.map((s) => (
          <li key={s.id} className={s.id === step ? 'active' : s.id < step ? 'done' : ''}>
            <span className="stepper-dot">{s.id < step ? '✓' : s.id + 1}</span>
            <span className="stepper-label">{s.label}</span>
          </li>
        ))}
      </ol>

      {draft && hasDraft && step === 0 && (
        <div className="resume-banner">
          <span>You have a saved draft from {new Date(draft.updatedAt).toLocaleString()}. Pick up where you left off?</span>
          <div className="resume-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={() => setErrors({})}>Continue draft</button>
            <button type="button" className="btn btn-ghost btn-sm danger" onClick={discardDraft}>Discard</button>
          </div>
        </div>
      )}

      <div className="wizard-body">
        {stepContent}

        <div className="wizard-nav">
          {step > 0 && (
            <button type="button" className="btn btn-ghost" onClick={back}>← Back</button>
          )}
          {step < 4 ? (
            <button type="button" className="btn btn-primary" onClick={next}>Next →</button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={submit} disabled={submitting}>
              {submitting ? 'Publishing…' : 'Publish property'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
