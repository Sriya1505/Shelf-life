import { useCallback, useEffect, useMemo, useState } from 'react';
import { itemApi, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import useItemActions from '../hooks/useItemActions';
import Shelf, { ShelfSlot } from '../components/Shelf';
import ItemTile from '../components/ItemTile';
import Modal from '../components/Modal';
import ItemForm from '../components/ItemForm';
import { EmptyState, ErrorState, Loading } from '../components/StateMessage';
import { CATEGORIES, LOCATION_ICONS, LOCATIONS, STATUSES } from '../utils/constants';

const SHELF_META = [
  { id: 'fridge', title: `${LOCATION_ICONS.fridge} Fridge`, emptyText: 'Nothing in the fridge matches these filters.' },
  { id: 'shelf', title: `${LOCATION_ICONS.shelf} Pantry shelf`, emptyText: 'Nothing on the pantry shelf matches these filters.' },
  { id: 'freezer', title: `${LOCATION_ICONS.freezer} Freezer`, emptyText: 'Nothing in the freezer matches these filters.' },
];

const INITIAL_FILTERS = {
  q: '',
  location: '',
  category: '',
  status: '',
  mine: false,
  includeConsumed: false,
  sort: 'expiryDate',
};

export default function DashboardPage() {
  const { user, myRole } = useAuth();
  const toast = useToast();

  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [page, setPage] = useState(1);
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [modalItem, setModalItem] = useState(null); // undefined = closed, null = add, object = edit
  const [modalOpen, setModalOpen] = useState(false);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const params = { page, limit: 50, sort: filters.sort };
      if (filters.q.trim()) params.q = filters.q.trim();
      if (filters.location) params.location = filters.location;
      if (filters.category) params.category = filters.category;
      if (filters.status) params.status = filters.status;
      if (filters.mine) params.mine = 'true';
      if (filters.includeConsumed && !filters.status) params.includeConsumed = 'true';

      const res = await itemApi.list(params);
      setItems(res.items);
      setPagination(res.pagination);
    } catch (err) {
      setError(errorMessage(err, 'Could not load pantry items'));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const actions = useItemActions(setItems, loadItems);

  const setFilter = (key) => (e) => {
    const val = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
    setFilters((f) => ({ ...f, [key]: val }));
    setPage(1);
  };

  const hasFilters = Boolean(
    filters.q || filters.location || filters.category || filters.status || filters.mine || filters.includeConsumed
  );

  const grouped = useMemo(() => {
    const map = { fridge: [], shelf: [], freezer: [] };
    for (const item of items) {
      if (map[item.location]) map[item.location].push(item);
    }
    return map;
  }, [items]);

  const visibleShelves = filters.location
    ? SHELF_META.filter((s) => s.id === filters.location)
    : SHELF_META;

  function openAdd() {
    setModalItem(null);
    setModalOpen(true);
  }

  function openEdit(item) {
    setModalItem(item);
    setModalOpen(true);
  }

  function handleSaved(_saved, wasEditing) {
    setModalOpen(false);
    setModalItem(null);
    toast.success(wasEditing ? 'Item updated' : 'Item added to shelf');
    loadItems();
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Pantry shelves</h1>
          <p>
            {pagination.total} {pagination.total === 1 ? 'item' : 'items'} shown · sorted by urgency
          </p>
        </div>
        <button type="button" className="btn btn-primary" onClick={openAdd}>
          + Add item
        </button>
      </div>

      <section className="filters" aria-label="Filter items">
        <div className="field field--grow">
          <label htmlFor="flt-q">Search</label>
          <input
            id="flt-q"
            className="input"
            type="search"
            placeholder="Milk, paneer, spinach…"
            value={filters.q}
            onChange={setFilter('q')}
          />
        </div>

        <div className="field">
          <label htmlFor="flt-loc">Location</label>
          <select id="flt-loc" className="select" value={filters.location} onChange={setFilter('location')}>
            <option value="">All locations</option>
            {LOCATIONS.map((loc) => (
              <option key={loc} value={loc}>
                {loc === 'shelf' ? 'Pantry shelf' : loc.charAt(0).toUpperCase() + loc.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="flt-cat">Category</label>
          <select id="flt-cat" className="select" value={filters.category} onChange={setFilter('category')}>
            <option value="">All categories</option>
            {CATEGORIES.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="flt-status">Status</label>
          <select id="flt-status" className="select" value={filters.status} onChange={setFilter('status')}>
            <option value="">Active only</option>
            {STATUSES.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div className="field">
          <label htmlFor="flt-sort">Sort</label>
          <select id="flt-sort" className="select" value={filters.sort} onChange={setFilter('sort')}>
            <option value="expiryDate">Expiring soonest</option>
            <option value="-expiryDate">Expiring latest</option>
            <option value="name">Name (A–Z)</option>
            <option value="-createdAt">Recently added</option>
          </select>
        </div>

        <label className="check">
          <input type="checkbox" checked={filters.mine} onChange={setFilter('mine')} />
          Mine only
        </label>

        {!filters.status && (
          <label className="check">
            <input type="checkbox" checked={filters.includeConsumed} onChange={setFilter('includeConsumed')} />
            Show eaten/wasted
          </label>
        )}

        {hasFilters && (
          <button
            type="button"
            className="btn btn-sm btn-quiet"
            onClick={() => {
              setFilters(INITIAL_FILTERS);
              setPage(1);
            }}
          >
            Reset
          </button>
        )}
      </section>

      {loading ? (
        <Loading label="Opening the fridge door" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadItems} />
      ) : items.length === 0 ? (
        <EmptyState title={hasFilters ? 'No items match those filters' : 'Your pantry is empty'}>
          <p className="muted">
            {hasFilters
              ? 'Try clearing a filter or switching back to active items.'
              : 'Add groceries with their expiry dates so flatmates know what to finish first.'}
          </p>
          {hasFilters ? (
            <button type="button" className="btn" onClick={() => setFilters(INITIAL_FILTERS)}>
              Clear filters
            </button>
          ) : (
            <button type="button" className="btn btn-primary" onClick={openAdd}>
              + Add first item
            </button>
          )}
        </EmptyState>
      ) : (
        <>
          {visibleShelves.map((shelf) => {
            const list = grouped[shelf.id] || [];
            return (
              <Shelf key={shelf.id} id={shelf.id} title={shelf.title} count={list.length} emptyText={shelf.emptyText}>
                {list.map((item) => (
                  <ShelfSlot key={item._id}>
                    <ItemTile
                      item={item}
                      user={user}
                      myRole={myRole}
                      actions={actions}
                      onEdit={openEdit}
                    />
                  </ShelfSlot>
                ))}
              </Shelf>
            );
          })}

          {pagination.pages > 1 && (
            <div style={{ display: 'flex', gap: 'var(--space-3)', alignItems: 'center', marginTop: 'var(--space-6)' }}>
              <button
                type="button"
                className="btn btn-sm"
                disabled={page <= 1}
                onClick={() => setPage((p) => p - 1)}
              >
                Previous
              </button>
              <span className="small muted">
                Page {pagination.page} of {pagination.pages}
              </span>
              <button
                type="button"
                className="btn btn-sm"
                disabled={page >= pagination.pages}
                onClick={() => setPage((p) => p + 1)}
              >
                Next
              </button>
            </div>
          )}
        </>
      )}

      {modalOpen && (
        <Modal title={modalItem ? `Edit ${modalItem.name}` : 'Add pantry item'} onClose={() => setModalOpen(false)}>
          <ItemForm item={modalItem} onSaved={handleSaved} onCancel={() => setModalOpen(false)} />
        </Modal>
      )}
    </>
  );
}
