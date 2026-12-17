import styles from './Shelf.module.css';

/**
 * One shelf of the fridge door. Children (jars) stand on a continuous shelf
 * edge; on small screens the shelf scrolls sideways with scroll-snap.
 */
export default function Shelf({ id, title, count, emptyText, children }) {
  const headingId = `shelf-${id}`;
  return (
    <section className={styles.shelf} aria-labelledby={headingId}>
      <header className={styles.head}>
        <h2 id={headingId}>{title}</h2>
        <span className={styles.count}>
          {count} {count === 1 ? 'item' : 'items'}
        </span>
      </header>

      {count === 0 ? (
        <p className={styles.empty}>{emptyText}</p>
      ) : (
        <ul className={styles.board}>
          {children}
          <li className={styles.filler} aria-hidden="true" />
        </ul>
      )}
    </section>
  );
}

export function ShelfSlot({ children }) {
  return <li className={styles.slot}>{children}</li>;
}
