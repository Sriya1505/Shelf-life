/**
 * Item name set in "freshness type": width/weight follow days left.
 * daysLeft comes from the API (computed server-side in the household's
 * timezone) - we deliberately don't recompute it from Date.now() here.
 */
export default function ItemName({ item, as: Tag = 'span', className = '' }) {
  const consumed = item.status === 'Eaten' || item.status === 'Wasted';
  const expired = !consumed && item.daysLeft < 0;

  const classes = [
    'freshness',
    expired && 'freshness--expired',
    consumed && 'freshness--consumed',
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag className={classes} style={{ '--days-left': Math.max(item.daysLeft, 0) }}>
      {item.name}
    </Tag>
  );
}
