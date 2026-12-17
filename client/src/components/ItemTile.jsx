import ItemName from './ItemName';
import ExpiryBadge from './ExpiryBadge';
import ClaimTape from './ClaimTape';
import { IconShare } from './Icons';
import { CATEGORY_ICONS } from '../utils/constants';
import { itemPermissions } from '../utils/permissions';
import styles from './ItemTile.module.css';

/** A "jar" standing on a shelf. */
export default function ItemTile({ item, user, myRole, actions, onEdit, compact = false }) {
  const p = itemPermissions(item, user, myRole);
  const busy = Boolean(actions.busy[item._id]);
  const conflict = actions.conflicts[item._id];
  const urgent = item.daysLeft <= 3;
  const ownerLabel = p.isOwner ? 'Yours' : `${item.owner?.name ?? 'Someone'}’s`;

  const srSummary = `${item.name}, ${item.quantity} ${item.unit}, ${ownerLabel}${
    item.claimedBy ? `, claimed by ${item.claimedBy.name}` : ''
  }`;

  return (
    <article
      className={`${styles.jar} ${urgent ? styles.urgent : ''} ${compact ? styles.compact : ''}`}
      aria-label={srSummary}
      aria-busy={busy}
    >
      {item.claimedBy && (
        <ClaimTape name={p.isClaimer ? 'You' : item.claimedBy.name} animate={Boolean(actions.pressed[item._id])} />
      )}

      <h3 className={styles.name}>
        <ItemName item={item} />
      </h3>

      <p className={styles.qty}>
        <span aria-hidden="true">{CATEGORY_ICONS[item.category]}</span> {item.quantity} {item.unit}
        <span className={styles.sep}>·</span>
        {item.category}
      </p>

      <ExpiryBadge item={item} />

      <p className={styles.owner}>
        {ownerLabel}
        {item.isShared && (
          <span className={styles.shared}>
            <IconShare /> Free for anyone
          </span>
        )}
      </p>

      {conflict && (
        <p className={styles.conflict} role="alert">
          {conflict}
        </p>
      )}

      <div className={styles.actions}>
        {p.canClaim && (
          <button type="button" className="btn btn-sm btn-primary" disabled={busy} onClick={() => actions.claim(item)}>
            Claim
          </button>
        )}
        {p.canConsume && (
          <button type="button" className="btn btn-sm" disabled={busy} onClick={() => actions.setStatus(item, 'Eaten')}>
            Eaten
          </button>
        )}

        {(p.canConsume || p.canRelease || p.canShare || p.canEdit || p.canDelete) && (
          <details className={styles.more}>
            <summary className="btn btn-sm btn-quiet">More</summary>
            <div className={styles.menu} role="group" aria-label={`More actions for ${item.name}`}>
              {p.canConsume && (
                <button type="button" disabled={busy} onClick={() => actions.setStatus(item, 'Wasted')}>
                  Mark as wasted
                </button>
              )}
              {p.canRelease && (
                <button type="button" disabled={busy} onClick={() => actions.release(item)}>
                  Release claim
                </button>
              )}
              {p.canShare && (
                <button type="button" disabled={busy} onClick={() => actions.toggleShared(item)}>
                  {item.isShared ? 'Stop sharing' : 'Mark free for anyone'}
                </button>
              )}
              {p.canEdit && onEdit && (
                <button type="button" disabled={busy} onClick={() => onEdit(item)}>
                  Edit
                </button>
              )}
              {p.canDelete && (
                <button type="button" className={styles.danger} disabled={busy} onClick={() => actions.remove(item)}>
                  Delete
                </button>
              )}
            </div>
          </details>
        )}
      </div>
    </article>
  );
}
