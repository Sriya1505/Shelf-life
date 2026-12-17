import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { householdApi, errorMessage, fieldErrors } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';

export default function HouseholdPage() {
  const { user, household, myRole, refresh, setHousehold } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [createName, setCreateName] = useState('');
  const [createErr, setCreateErr] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [joinErr, setJoinErr] = useState('');
  const [busy, setBusy] = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    const trimmed = createName.trim();
    if (trimmed.length < 2) {
      setCreateErr('Household name must be at least 2 characters');
      return;
    }
    setCreateErr('');
    setBusy(true);
    try {
      await householdApi.create({ name: trimmed });
      await refresh();
      toast.success(`Created ${trimmed}`);
      navigate('/');
    } catch (err) {
      const fe = fieldErrors(err);
      setCreateErr(fe.name || errorMessage(err, 'Could not create household'));
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(e) {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!/^[A-Z0-9]{6}$/.test(code)) {
      setJoinErr('Invite code must be 6 letters or numbers');
      return;
    }
    setJoinErr('');
    setBusy(true);
    try {
      const joined = await householdApi.join({ inviteCode: code });
      await refresh();
      toast.success(`Joined ${joined.name}`);
      navigate('/');
    } catch (err) {
      const fe = fieldErrors(err);
      setJoinErr(fe.inviteCode || errorMessage(err, 'Could not join household'));
    } finally {
      setBusy(false);
    }
  }

  async function handleRegenerate() {
    setBusy(true);
    try {
      const { inviteCode } = await householdApi.regenerateCode();
      setHousehold((h) => (h ? { ...h, inviteCode } : h));
      toast.success('New invite code generated');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function handleCopyCode() {
    if (!household?.inviteCode) return;
    try {
      await navigator.clipboard.writeText(household.inviteCode);
      toast.info(`Copied ${household.inviteCode}`);
    } catch {
      toast.info(`Invite code: ${household.inviteCode}`);
    }
  }

  async function handleLeave() {
    const others = (household?.members || []).filter((m) => (m.user?._id ?? m.user) !== user?._id);
    const msg =
      others.length === 0
        ? 'You are the last member. Leaving will delete this household and all its pantry items. Continue?'
        : 'Leave this household? Any items you claimed will be released.';
    if (!window.confirm(msg)) return;

    setBusy(true);
    try {
      await householdApi.leave();
      await refresh();
      toast.info('You left the household');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (!household) {
    return (
      <>
        <div className="page-head">
          <div>
            <h1>Set up your household</h1>
            <p>Create a shared pantry for your flat, or join one using an invite code.</p>
          </div>
        </div>

        <div className="house-grid">
          <section className="panel">
            <h2>Create a household</h2>
            <p className="muted small">You become the household owner and get a 6-character code to share.</p>

            <form onSubmit={handleCreate} noValidate>
              <div className="field">
                <label htmlFor="hh-name">Household name</label>
                <input
                  id="hh-name"
                  className="input"
                  maxLength={60}
                  placeholder="e.g. Flat 4B"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  aria-invalid={Boolean(createErr)}
                />
                {createErr && <span className="field-error">{createErr}</span>}
              </div>

              <button type="submit" className="btn btn-primary" disabled={busy}>
                Create household
              </button>
            </form>
          </section>

          <section className="panel">
            <h2>Join with an invite code</h2>
            <p className="muted small">Ask a flatmate for their 6-character ShelfLife code (demo: DEMO42).</p>

            <form onSubmit={handleJoin} noValidate>
              <div className="field">
                <label htmlFor="hh-code">Invite code</label>
                <input
                  id="hh-code"
                  className="input"
                  maxLength={6}
                  placeholder="e.g. DEMO42"
                  style={{ textTransform: 'uppercase', letterSpacing: '0.12em' }}
                  value={joinCode}
                  onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                  aria-invalid={Boolean(joinErr)}
                />
                {joinErr && <span className="field-error">{joinErr}</span>}
              </div>

              <button type="submit" className="btn" disabled={busy}>
                Join household
              </button>
            </form>
          </section>
        </div>
      </>
    );
  }

  const otherMembers = household.members.filter((m) => (m.user?._id ?? m.user) !== user?._id);
  const ownerBlockedFromLeaving = myRole === 'owner' && otherMembers.length > 0;

  return (
    <>
      <div className="page-head">
        <div>
          <h1>{household.name}</h1>
          <p>
            You are signed in as <strong>{user?.name}</strong> ({myRole}).
          </p>
        </div>
      </div>

      <div className="house-grid">
        <section className="panel stack">
          <div>
            <h2>Invite flatmates</h2>
            <p className="muted small">Share this code so roommates can join this pantry.</p>
          </div>

          <div>
            <span className="invite-code" aria-label={`Invite code ${household.inviteCode}`}>
              {household.inviteCode}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-sm" onClick={handleCopyCode}>
              Copy code
            </button>
            {myRole === 'owner' && (
              <button type="button" className="btn btn-sm" disabled={busy} onClick={handleRegenerate}>
                Regenerate code
              </button>
            )}
          </div>

          <hr style={{ border: 0, borderTop: 'var(--hairline)', width: '100%' }} />

          <div>
            <button
              type="button"
              className="btn btn-sm btn-danger"
              disabled={busy || ownerBlockedFromLeaving}
              onClick={handleLeave}
            >
              Leave household
            </button>
            {ownerBlockedFromLeaving && (
              <p className="muted small" style={{ marginTop: 'var(--space-2)' }}>
                The owner cannot leave while other members remain.
              </p>
            )}
          </div>
        </section>

        <section className="panel">
          <h2>Members ({household.members.length})</h2>
          <ul className="members">
            {household.members.map((m) => {
              const member = m.user || {};
              const isMe = (member._id ?? m.user) === user?._id;
              return (
                <li key={member._id ?? m.user}>
                  <div>
                    <strong>
                      {member.name || 'Member'}
                      {isMe ? ' (you)' : ''}
                    </strong>
                    {member.email && <div className="muted small">{member.email}</div>}
                  </div>
                  <span className="small muted">{m.role}</span>
                </li>
              );
            })}
          </ul>
        </section>
      </div>
    </>
  );
}
