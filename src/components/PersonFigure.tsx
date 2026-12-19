import { personSvg } from './person-figure';

// A walking person on the plan. `walking` swings legs and arms, `faceLeft` mirrors the figure.
export default function PersonFigure({ id, female, walking, faceLeft, className = '' }: { id: number; female: boolean; walking: boolean; faceLeft: boolean; className?: string }) {
  return (
    <span
      aria-hidden
      className={`block ${walking ? 'is-walking' : ''} ${faceLeft ? 'fig-flip' : ''} ${className}`}
      dangerouslySetInnerHTML={{ __html: personSvg(id, female) }}
    />
  );
}
