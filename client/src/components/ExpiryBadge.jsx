import { IconEaten, IconExpired, IconFresh, IconSoon, IconWasted } from './Icons';
import { expiryLabel, urgencyLevel } from '../utils/items';

const COLORS = {
  green: 'var(--chard-ink)',
  amber: 'var(--amber-ink)',
  red: 'var(--tomato-ink)',
  grey: 'var(--brine-soft)',
};

/**
 * Status line: icon + words + colour (green > 3 days, amber 0-3, red expired).
 * Colour is never the only signal.
 */
export default function ExpiryBadge({ item, className = '' }) {
  let level;
  let icon;
  let text;

  if (item.status === 'Eaten') {
    level = 'grey';
    icon = <IconEaten />;
    text = item.consumedBy ? `Eaten by ${item.consumedBy.name}` : 'Eaten';
  } else if (item.status === 'Wasted') {
    level = 'grey';
    icon = <IconWasted />;
    text = 'Wasted';
  } else {
    level = urgencyLevel(item.daysLeft);
    icon = { green: <IconFresh />, amber: <IconSoon />, red: <IconExpired /> }[level];
    text = expiryLabel(item.daysLeft);
  }

  return (
    <span
      className={className}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '0.35em',
        color: COLORS[level],
        fontWeight: 600,
        fontSize: 'var(--step--1)',
      }}
    >
      {icon}
      {text}
    </span>
  );
}
