import { useCallback, useEffect, useState } from 'react';
import { shoppingApi, errorMessage, fieldErrors } from '../api/client';
import { useToast } from '../context/ToastContext';
import Modal from '../components/Modal';
import ItemForm from '../components/ItemForm';
import { EmptyState, ErrorState, Loading } from '../components/StateMessage';
import { CATEGORIES, CATEGORY_ICONS, UNITS } from '../utils/constants';

export default function ShoppingPage() {
  const toast = useToast();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const [name, setName] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [unit, setUnit] = useState('pcs');
  const [category, setCategory] = useState('Other');
  const [formErr, setFormErr] = useState('');

  const [restockTarget, setRestockTarget] = useState(null);

  const loadList = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setItems(await shoppingApi.list());
    } catch (err) {
      setError(errorMessage(err, 'Could not load shopping list'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadList();
  }, [loadList]);

  async function handleAdd(e) {
    e.preventDefault();
    const trimmed = name.trim();
    const qty = Number(quantity);
    if (!trimmed) {
      setFormErr('Enter an item name');
      return;
    }
    if (!Number.isFinite(qty) || qty <= 0) {
      setFormErr('Quantity must be greater than 0');
      return;
    }
    setFormErr('');
    setBusy(true);
    try {
      const created = await shoppingApi.add({ name: trimmed, quantity: qty, unit, category });
      setItems((list) => [created, ...list]);
      setName('');
      setQuantity('1');
      toast.success(`Added ${created.name} to shopping list`);
    } catch (err) {
      const fe = fieldErrors(err);
      setFormErr(fe.name || fe.quantity || errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleToggle(item) {
    try {
      const updated = await shoppingApi.update(item._id, { checked: !item.checked });
      setItems((list) =>
        list
          .map((x) => (x._id === item._id ? updated : x))
          .sort((a, b) => Number(a.checked) - Number(b.checked))
      );
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function handleDelete(item) {
    try {
      await shoppingApi.remove(item._id);
      setItems((list) => list.filter((x) => x._id !== item._id));
    } catch (err) {
      toast.error(errorMessage(err));
    }
  }

  async function handleSync() {
    setBusy(true);
    try {
      const res = await shoppingApi.sync();
      setItems(res.items);
      toast.info(res.added ? `Added ${res.added} item(s) from consumed history` : 'Shopping list is already up to date');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleClearChecked() {
    setBusy(true);
    try {
      await shoppingApi.clearChecked();
      setItems((list) => list.filter((x) => !x.checked));
      toast.success('Cleared checked items');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleRestocked() {
    const target = restockTarget;
    setRestockTarget(null);
    toast.success(`Added ${target.name} back to your shelves`);
    if (target && !target.checked) {
      try {
        const updated = await shoppingApi.update(target._id, { checked: true });
        setItems((list) => list.map((x) => (x._id === target._id ? updated : x)));
      } catch {
        // Non-fatal if already deleted.
      }
    }
  }

  const checkedCount = items.filter((i) => i.checked).length;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Shopping list</h1>
          <p>Auto-built when items are eaten or wasted and no stock remains on your shelves.</p>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-sm" disabled={busy} onClick={handleSync}>
            Sync from consumed
          </button>
          {checkedCount > 0 && (
            <button type="button" className="btn btn-sm btn-quiet" disabled={busy} onClick={handleClearChecked}>
              Clear checked ({checkedCount})
            </button>
          )}
        </div>
      </div>

      <form className="filters" onSubmit={handleAdd} noValidate aria-label="Add shopping item">
        <div className="field field--grow">
          <label htmlFor="shop-name">Need to buy</label>
          <input
            id="shop-name"
            className="input"
            maxLength={80}
            placeholder="e.g. Milk, Eggs, Coriander…"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <div className="field" style={{ minWidth: 100 }}>
          <label htmlFor="shop-qty">Qty</label>
          <input
            id="shop-qty"
            className="input"
            type="number"
            min="0.01"
            step="any"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
          />
        </div>
        <div className="field" style={{ minWidth: 100 }}>
          <label htmlFor="shop-unit">Unit</label>
          <select id="shop-unit" className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
            {UNITS.map((u) => (
              <option key={u} value={u}>
                {u}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label htmlFor="shop-cat">Category</label>
          <select id="shop-cat" className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          + Add
        </button>
      </form>
      {formErr && (
        <p className="form-error" role="alert" style={{ marginBottom: 'var(--space-4)' }}>
          {formErr}
        </p>
      )}

      {loading ? (
        <Loading label="Loading shopping list" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadList} />
      ) : items.length === 0 ? (
        <EmptyState title="Your shopping list is empty">
          <p className="muted">
            When flatmates finish or waste an item, ShelfLife adds it here automatically—or click “Sync from consumed”
            above.
          </p>
        </EmptyState>
      ) : (
        <section className="panel">
          <ul className="members" style={{ marginTop: 0 }}>
            {items.map((item) => (
              <li key={item._id} style={{ alignItems: 'center' }}>
                <label className="check" style={{ flex: 1 }}>
                  <input type="checkbox" checked={item.checked} onChange={() => handleToggle(item)} />
                  <span style={{ textDecoration: item.checked ? 'line-through' : 'none', opacity: item.checked ? 0.6 : 1 }}>
                    <span aria-hidden="true">{CATEGORY_ICONS[item.category]} </span>
                    <strong>{item.name}</strong> · {item.quantity} {item.unit}
                    {item.source === 'auto' && (
                      <span className="small muted" style={{ marginLeft: '0.5rem' }}>
                        (auto from consumed)
                      </span>
                    )}
                  </span>
                </label>

                <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                  {!item.checked && (
                    <button type="button" className="btn btn-sm" onClick={() => setRestockTarget(item)}>
                      Restock to pantry
                    </button>
                  )}
                  <button type="button" className="btn btn-sm btn-quiet" onClick={() => handleDelete(item)}>
                    Remove
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {restockTarget && (
        <Modal title={`Restock ${restockTarget.name}`} onClose={() => setRestockTarget(null)}>
          <ItemForm
            initialValues={restockTarget}
            onSaved={handleRestocked}
            onCancel={() => setRestockTarget(null)}
          />
        </Modal>
      )}
    </>
  );
}
