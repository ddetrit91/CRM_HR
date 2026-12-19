import type { Status } from '@/lib/employees';
import { BACKDROPS, personBody } from './person-figure';

// A portrait of the person: the same little figure as on the office plan, cropped to head and shoulders.
// The ring tells the status (solid: in the office, dashed: outside, grey: not at work); the status is always written nearby too.
// The picture uses only fixed colours picked by the id, never text from the database.
export default function Avatar({ id, status, female = false, className = 'size-10' }: { id: number; status: Status; female?: boolean; className?: string }) {
  const svg = `<svg viewBox="3 0.500 18 18" width="100%" height="100%" aria-hidden="true"><rect x="0" y="0" width="24" height="24" fill="${BACKDROPS[id % BACKDROPS.length]}"/>${personBody(id, true, female)}</svg>`;
  return (
    <span aria-hidden className={`avatar avatar-${status} ${className}`}>
      <span className="avatar-pic" dangerouslySetInnerHTML={{ __html: svg }} />
      <span className="avatar-dot" />
    </span>
  );
}
