import { useState } from 'react';
import { itemApi, errorMessage, fieldErrors } from '../api/client';
import { CATEGORIES, LOCATIONS, UNITS } from '../utils/constants';
import { localDateString, validateItem } from '../utils/items';

const LOCATION_LABELS = { fridge: 'Fridge', shelf: 'Pantry shelf', freezer: 'Freezer' };

function toFormValues(item, initialValues) {
  if (!item) {
    return {
      name: initialValues?.name || '',
      quantity: initialValues?.quantity != null ? String(initialValues.quantity) : '1',
      unit: initialValues?.unit || 'pcs',
      category: initialValues?.category || 'Other',
      location: initialValues?.location || 'fridge',
      expiryDate: localDateString(3),
      isShared: false,
    };
  }
  return {
    name: item.name,
    quantity: String(item.quantity),
    unit: item.unit,
    category: item.category,
    location: item.location,
    expiryDate: item.expiryDate.slice(0, 10), // stored as UTC midnight of the calendar day
    isShared: item.isShared,
  };
}

/** Add / edit form. Client rules mirror the server's Zod schema; server errors are shown per field. */
export default function ItemForm({ item, initialValues, onSaved, onCancel }) {
  const editing = Boolean(item);
  const [values, setValues] = useState(() => toFormValues(item, initialValues));
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [barcode, setBarcode] = useState('');
  const [barcodeMsg, setBarcodeMsg] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  async function handleBarcodeLookup() {
    const code = barcode.trim();
    if (!/^\d{8,14}$/.test(code)) {
      setBarcodeMsg('Enter an 8 to 14 digit barcode');
      return;
    }
    setLookingUp(true);
    setBarcodeMsg('');
    try {
      const product = await itemApi.lookupBarcode(code);
      setValues((v) => ({
        ...v,
        name: product.name || v.name,
        category: product.category || v.category,
        quantity: product.quantity != null ? String(product.quantity) : v.quantity,
        unit: product.unit || v.unit,
      }));
      setErrors({});
      setBarcodeMsg(`Filled from Open Food Facts: ${product.name}`);
    } catch (err) {
      setBarcodeMsg(errorMessage(err, 'Could not find product'));
    } finally {
      setLookingUp(false);
    }
  }

  const set = (field) => (e) => {
    const value = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setValues((v) => ({ ...v, [field]: value }));
    if (errors[field]) setErrors((er) => ({ ...er, [field]: undefined }));
  };

  const isPast = values.expiryDate && values.expiryDate < localDateString(0);

  async function handleSubmit(e) {
    e.preventDefault();
    const clientErrors = validateItem(values);
    setErrors(clientErrors);
    setFormError('');
    if (Object.keys(clientErrors).length) return;

    const body = { ...values, name: values.name.trim(), quantity: Number(values.quantity) };
    setSubmitting(true);
    try {
      const saved = editing ? await itemApi.update(item._id, body) : await itemApi.create(body);
      onSaved(saved, editing);
    } catch (err) {
      const fe = fieldErrors(err);
      setErrors(fe);
      setFormError(Object.keys(fe).length ? 'Fix the highlighted fields and try again.' : errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  const fieldProps = (name) => ({
    id: `f-${name}`,
    value: values[name],
    onChange: set(name),
    'aria-invalid': Boolean(errors[name]),
    'aria-describedby': errors[name] ? `e-${name}` : undefined,
  });

  const renderError = (name) =>
    errors[name] ? (
      <span className="field-error" id={`e-${name}`}>
        {errors[name]}
      </span>
    ) : null;

  return (
    <form onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="form-error" role="alert">
          {formError}
        </p>
      )}

      <div className="form-grid">
        {!editing && (
          <div className="field span-2">
            <label htmlFor="f-barcode">Barcode lookup (Open Food Facts)</label>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <input
                id="f-barcode"
                className="input"
                inputMode="numeric"
                placeholder="e.g. 3017620422003"
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
              />
              <button type="button" className="btn" disabled={lookingUp} onClick={handleBarcodeLookup}>
                {lookingUp ? 'Looking up…' : 'Look up'}
              </button>
            </div>
            {barcodeMsg && <span className="small muted">{barcodeMsg}</span>}
          </div>
        )}

        <div className="field span-2">
          <label htmlFor="f-name">Name</label>
          <input className="input" maxLength={80} autoComplete="off" placeholder="e.g. Paneer" {...fieldProps('name')} />
          {renderError('name')}
        </div>

        <div className="field">
          <label htmlFor="f-quantity">Quantity</label>
          <input className="input" type="number" inputMode="decimal" min="0.01" step="any" {...fieldProps('quantity')} />
          {renderError('quantity')}
        </div>

        <div className="field">
          <label htmlFor="f-unit">Unit</label>
          <select className="select" {...fieldProps('unit')}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
          {renderError('unit')}
        </div>

        <div className="field">
          <label htmlFor="f-category">Category</label>
          <select className="select" {...fieldProps('category')}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          {renderError('category')}
        </div>

        <div className="field">
          <label htmlFor="f-location">Where is it?</label>
          <select className="select" {...fieldProps('location')}>
            {LOCATIONS.map((l) => (
              <option key={l} value={l}>
                {LOCATION_LABELS[l]}
              </option>
            ))}
          </select>
          {renderError('location')}
        </div>

        <div className="field span-2">
          <label htmlFor="f-expiryDate">Expiry date</label>
          <input className="input" type="date" {...fieldProps('expiryDate')} />
          {renderError('expiryDate')}
          {!errors.expiryDate && isPast && (
            <span className="field-hint">This date has passed. The item will be added as expired so you can log it.</span>
          )}
        </div>

        <label className="check span-2">
          <input type="checkbox" checked={values.isShared} onChange={set('isShared')} />
          Free for anyone in the flat
        </label>
      </div>

      <div className="form-actions">
        <button type="button" className="btn btn-quiet" onClick={onCancel}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={submitting}>
          {submitting ? 'Saving…' : editing ? 'Save changes' : 'Add item'}
        </button>
      </div>
    </form>
  );
}
