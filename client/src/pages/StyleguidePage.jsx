import { Link } from 'react-router-dom';

const SWATCHES = [
  { name: 'Frost', varName: '--frost', hex: '#EAF2F2' },
  { name: 'Enamel', varName: '--enamel', hex: '#FBFCFA' },
  { name: 'Brine', varName: '--brine', hex: '#16323A' },
  { name: 'Chard', varName: '--chard', hex: '#2E7D52' },
  { name: 'Amber', varName: '--amber', hex: '#E29A1E' },
  { name: 'Tomato', varName: '--tomato', hex: '#C8372D' },
  { name: 'Tape', varName: '--tape', hex: '#EBD98F' },
];

const SPECIMEN = [
  { label: '8+ days', daysLeft: 8, name: 'Basmati rice' },
  { label: '5 days', daysLeft: 5, name: 'Green chillies' },
  { label: '2 days', daysLeft: 2, name: 'Paneer' },
  { label: '0 days', daysLeft: 0, name: 'Curd' },
];

export default function StyleguidePage() {
  return (
    <main className="page stack">
      <div className="page-head">
        <div>
          <h1>ShelfLife styleguide</h1>
          <p>“The fridge door” — palette tokens, modular type scale, and freshness typography.</p>
        </div>
        <Link to="/" className="btn btn-sm">
          Back to app
        </Link>
      </div>

      <section className="panel">
        <h2>Palette</h2>
        <div className="swatches" style={{ marginTop: 'var(--space-4)' }}>
          {SWATCHES.map((s) => (
            <div key={s.name} className="swatch">
              <div style={{ background: `var(${s.varName})` }} />
              <p>
                <strong>{s.name}</strong>
                <br />
                <code>{s.hex}</code>
              </p>
            </div>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Freshness type</h2>
        <p className="muted small">
          Item names use variable font width and weight driven by <code>--days-left</code> (0–8).
        </p>

        <div>
          {SPECIMEN.map((row) => (
            <div key={row.label} className="specimen-row">
              <span className="small muted">{row.label}</span>
              <span className="freshness" style={{ '--days-left': row.daysLeft, fontSize: 'var(--step-3)' }}>
                {row.name}
              </span>
            </div>
          ))}
          <div className="specimen-row">
            <span className="small muted">Expired</span>
            <span className="freshness freshness--expired" style={{ fontSize: 'var(--step-3)' }}>
              Coriander
            </span>
          </div>
          <div className="specimen-row">
            <span className="small muted">Consumed</span>
            <span className="freshness freshness--consumed" style={{ fontSize: 'var(--step-3)' }}>
              Yogurt cups
            </span>
          </div>
        </div>
      </section>
    </main>
  );
}
