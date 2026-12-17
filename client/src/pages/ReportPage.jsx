import { useCallback, useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { reportApi, errorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { ErrorState, Loading } from '../components/StateMessage';

function currentMonthValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

export default function ReportPage() {
  const toast = useToast();
  const [month, setMonth] = useState(currentMonthValue);
  const [report, setReport] = useState(null);
  const [digest, setDigest] = useState(null);
  const [sendingDigest, setSendingDigest] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [wasteData, digestData] = await Promise.all([reportApi.waste({ month }), reportApi.digest()]);
      setReport(wasteData);
      setDigest(digestData);
    } catch (err) {
      setError(errorMessage(err, 'Could not load waste report'));
    } finally {
      setLoading(false);
    }
  }, [month]);

  async function handleSendDigest() {
    setSendingDigest(true);
    try {
      const res = await reportApi.sendDigest();
      setDigest(res);
      toast.info(res.sent ? 'Weekly digest emailed to household' : 'Digest preview generated (configure RESEND_API_KEY for live email)');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setSendingDigest(false);
    }
  }

  useEffect(() => {
    loadReport();
  }, [loadReport]);

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Waste report</h1>
          <p>Monthly food saved vs wasted, waste by category, and member rescue scores.</p>
        </div>

        <div className="field">
          <label htmlFor="report-month">Month</label>
          <input
            id="report-month"
            className="input"
            type="month"
            value={month}
            onChange={(e) => e.target.value && setMonth(e.target.value)}
          />
        </div>
      </div>

      {loading ? (
        <Loading label="Crunching monthly pantry stats" />
      ) : error ? (
        <ErrorState message={error} onRetry={loadReport} />
      ) : report ? (
        <>
          <section className="stat-row" aria-label="Monthly summary">
            <div className="stat">
              <span className="numeral" style={{ color: 'var(--chard-ink)' }}>
                {report.saved}
              </span>
              <span className="stat-label">Items saved (eaten)</span>
            </div>
            <div className="stat">
              <span className="numeral" style={{ color: 'var(--tomato-ink)' }}>
                {report.wasted}
              </span>
              <span className="stat-label">Items wasted</span>
            </div>
            <div className="stat">
              <span className="numeral">{report.wasteRate}%</span>
              <span className="stat-label">Waste rate ({report.month})</span>
            </div>
            <div className="stat">
              <span className="numeral" style={{ color: 'var(--amber-ink)' }}>
                {report.atRisk.useSoon + report.atRisk.expired}
              </span>
              <span className="stat-label">
                At risk now ({report.atRisk.useSoon} soon · {report.atRisk.expired} expired)
              </span>
            </div>
          </section>

          <div className="report-grid">
            <section className="panel">
              <h2>Waste by category</h2>
              <p className="chart-summary">Items marked as Wasted in {report.month}.</p>
              {report.wasteByCategory.length === 0 ? (
                <p className="muted">No wasted items recorded in {report.month}.</p>
              ) : (
                <div style={{ width: '100%', height: 260 }}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={report.wasteByCategory} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#c9d8d8" />
                      <XAxis dataKey="category" tick={{ fill: '#16323a', fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: '#16323a', fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Wasted" fill="#c8372d" radius={[2, 2, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </section>

            <section className="panel">
              <h2>Rescue scoreboard</h2>
              <p className="chart-summary">
                Items eaten while marked “Use soon” (or claimed while “Use soon”).
              </p>
              {report.rescueScores.length === 0 ? (
                <p className="muted">No household members found.</p>
              ) : (
                <ol className="rank-list">
                  {report.rescueScores.map((m) => (
                    <li key={m.userId}>
                      <div>
                        <strong>{m.name}</strong>
                        <div className="small muted">
                          {m.eaten} eaten · {m.wasted} wasted
                        </div>
                      </div>
                      <span className="numeral" style={{ color: 'var(--chard-ink)' }}>
                        {m.rescued} rescued
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </section>
          </div>

          {digest && (
            <section className="panel" style={{ marginTop: 'var(--space-6)' }}>
              <div className="page-head" style={{ marginBottom: 'var(--space-3)' }}>
                <div>
                  <h2>Weekly email digest</h2>
                  <p className="chart-summary" style={{ margin: 0 }}>
                    Scheduled Mondays at 08:00 · Recipients: {digest.recipients.join(', ') || 'none'}
                  </p>
                </div>
                <button type="button" className="btn btn-sm" disabled={sendingDigest} onClick={handleSendDigest}>
                  {sendingDigest ? 'Sending…' : 'Send / preview digest'}
                </button>
              </div>
              <p className="small">
                <strong>Subject:</strong> {digest.subject}
              </p>
              <pre
                style={{
                  margin: 0,
                  padding: 'var(--space-3)',
                  background: 'var(--frost)',
                  border: 'var(--hairline)',
                  whiteSpace: 'pre-wrap',
                  fontSize: 'var(--step--1)',
                  fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                }}
              >
                {digest.text}
              </pre>
            </section>
          )}
        </>
      ) : null}
    </>
  );
}
