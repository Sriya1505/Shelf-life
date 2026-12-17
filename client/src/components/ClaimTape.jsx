import styles from './ClaimTape.module.css';

/**
 * Masking-tape label pressed onto a claimed item.
 * The press animation runs only right after the user's own claim (animate=true);
 * existing claims just show the label. This is the app's only decorative motion.
 */
export default function ClaimTape({ name, animate = false }) {
  return (
    <span className={`${styles.tape} ${animate ? styles.press : ''}`}>
      <span className="visually-hidden">Claimed by </span>
      {name === 'You' ? 'Yours tonight' : `${name}’s`}
    </span>
  );
}
