import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { itemApi, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import useItemActions from '../hooks/useItemActions';
import RadarRuler from '../components/RadarRuler';
import { EmptyState, ErrorState, Loading } from '../components/StateMessage';

const HORIZONS = [3, 7, 14];

export default function RadarPage() {
  const { user, myRole } = useAuth();
  const [days, setDays] = useState(3);
  const [includeExpired, setIncludeExpired] = useState(true);
  const [today, setToday] = useState(() => new Date().toISOString().slice(0, 10) + 'T00:00:00.000Z');
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadRadar = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await itemApi.expiring({ days, includeExpired: includeExpired ? 'true' : 'false' });
      setToday(res.today);
      setItems(res.items);
    } catch (err) {
      setError(errorMessage(err, 'Could not load expiry radar'));
    } finally {
      setLoading(false);
    }
  }, [days, includeExpired]);

  useEffect(() => {
    loadRadar();
  }, [loadRadar]);

  const actions = useItemActions(setItems, loadRadar);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Expiry radar</h1>
          <p>Sorted by urgency. Claim near-expiry food so it gets cooked instead of binned.</p>
        </div>

        <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', alignItems: 'center' }}>
          {HORIZONS.map((h) => (
            <button
              key={h}
              type="button"
              className={`btn btn-sm ${days === h ? 'btn-primary' : ''}`}
              onClick={() => setDays(h)}
            >
              Within {h} days
            </button>
          ))}
          <label className="check" style={{ marginLeft: 'var(--space-2)' }}>
            <input
              type="checkbox"
              checked={includeExpired}
              onChange={(e) => setIncludeExpired(e.target.checked)}
            />
            Include expired
          </label>
        </div>
      </div>

      {loading ? (
        <Loading label="Scanning expiry dates" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadRadar} />
      ) : items.length === 0 ? (
        <EmptyState title={`Nothing expiring within ${days} days`}>
          <p className="muted">Everything on your shelves looks safe for now.</p>
          <Link to="/" className="btn">
            Back to shelves
          </Link>
        </EmptyState>
      ) : (
        <RadarRuler
          today={today}
          items={items}
          horizon={days}
          user={user}
          myRole={myRole}
          actions={actions}
        />
      )}
    </>
  );
}
