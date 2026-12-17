import { buildRadarZones, placeOnRuler } from '../utils/radar';
import ItemName from './ItemName';
import ClaimTape from './ClaimTape';
import { expiryLabel } from '../utils/items';
import { itemPermissions } from '../utils/permissions';
import styles from './RadarRuler.module.css';

/**
 * Horizontal ruler of days: Expired zone, then today .. today+horizon.
 * Items sit in the column of their expiry day, so position encodes time.
 * Below 760px it becomes a vertical timeline with the same logic.
 */
export default function RadarRuler({ today, items, horizon = 7, user, myRole, actions }) {
  const zones = buildRadarZones(today, horizon);
  const columns = placeOnRuler(items, horizon);

  return (
    <ol className={styles.ruler} style={{ '--days': horizon + 1 }} aria-label="Expiry ruler">
      {zones.map((zone) => {
        const zoneItems = columns.get(zone.column) || [];
        const tone = zone.column === 0 ? styles.expired : zone.daysLeft <= 3 ? styles.soon : '';
        return (
          <li key={zone.key} className={`${styles.zone} ${tone}`}>
            <div className={styles.tick}>
              <span className={styles.day}>{zone.label}</span>
              <span className={styles.date}>{zone.sublabel}</span>
            </div>

            {zoneItems.length === 0 ? (
              <p className={styles.none}>
                <span className="visually-hidden">Nothing expiring {zone.label.toLowerCase()}</span>
                <span aria-hidden="true">–</span>
              </p>
            ) : (
              <ul className={styles.stack}>
                {zoneItems.map((item) => {
                  const p = itemPermissions(item, user, myRole);
                  const busy = Boolean(actions.busy[item._id]);
                  const conflict = actions.conflicts[item._id];
                  return (
                    <li key={item._id} className={styles.item}>
                      {item.claimedBy && (
                        <ClaimTape
                          name={p.isClaimer ? 'You' : item.claimedBy.name}
                          animate={Boolean(actions.pressed[item._id])}
                        />
                      )}
                      <ItemName item={item} className={styles.name} />
                      <span className={styles.meta}>
                        <span className="visually-hidden">{expiryLabel(item.daysLeft)}. </span>
                        {p.isOwner ? 'Yours' : `${item.owner?.name}’s`} · {item.quantity} {item.unit}
                        {item.isShared && ' · free for anyone'}
                      </span>
                      {conflict && (
                        <span className={styles.conflict} role="alert">
                          {conflict}
                        </span>
                      )}
                      <span className={styles.actions}>
                        {p.canClaim && (
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            disabled={busy}
                            onClick={() => actions.claim(item)}
                            aria-label={`Claim ${item.name}`}
                          >
                            Claim
                          </button>
                        )}
                        {p.canConsume && (
                          <button
                            type="button"
                            className="btn btn-sm"
                            disabled={busy}
                            onClick={() => actions.setStatus(item, zone.column === 0 ? 'Wasted' : 'Eaten')}
                            aria-label={`Mark ${item.name} as ${zone.column === 0 ? 'wasted' : 'eaten'}`}
                          >
                            {zone.column === 0 ? 'Wasted' : 'Eaten'}
                          </button>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ul>
            )}
          </li>
        );
      })}
    </ol>
  );
}
