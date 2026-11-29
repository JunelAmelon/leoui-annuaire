const BUBBLES = [
  { left: '18%', delay: '0s' }, { left: '34%', delay: '.5s' }, { left: '52%', delay: '1s' },
  { left: '70%', delay: '.3s' }, { left: '84%', delay: '.8s' },
];

/** Bulles de champagne : à placer dans un bouton `relative overflow-hidden` pendant l'envoi. */
export default function BubbleSpinner() {
  return (
    <span className="lo-bubbles" aria-hidden="true">
      {BUBBLES.map((b) => <s key={b.left} style={{ left: b.left, animationDelay: b.delay }} />)}
    </span>
  );
}
