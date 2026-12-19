import type { Status } from '@/lib/employees';

const RING: Record<Status, string> = { in: 'ring-lamp', out: 'ring-muted', off: 'ring-off' };
const DOT: Record<Status, string> = { in: 'bg-lamp', out: 'bg-muted', off: 'bg-off' };

function initials(name: string) {
  return name.split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
}

// One workstation drawn like a real desk: tabletop with a monitor, the chair with the person on it, the name below.
// Used by the plan for viewing and for editing, so both look the same.
export default function DeskTile({
  label,
  pc,
  person,
  freeText,
  selected = false,
  mine = false,
  away = false,
}: {
  label: string;
  pc: string;
  person: { fullName: string; status: Status } | null;
  freeText: string;
  selected?: boolean;
  mine?: boolean;
  away?: boolean; // the person is in the office but walking around, so the chair is empty
}) {
  return (
    <div
      className={`relative w-[4.9rem] rounded-lg border bg-surface p-1.5 text-center ${
        selected ? 'border-accent ring-2 ring-accent/50' : 'border-border'
      } ${mine ? 'ring-2 ring-accent ring-offset-2 ring-offset-bg' : ''}`}
    >
      <span className="absolute -left-2 -top-2 grid size-6 place-items-center rounded-full bg-accent text-[0.65rem] font-medium text-accent-fg">
        {label}
      </span>

      {/* tabletop with the monitor */}
      <div className="rounded-md border border-border bg-surface-2 px-1 pb-1 pt-1.5">
        <div className="mx-auto h-3.5 w-8 rounded-[3px] border border-muted/50 bg-text/80" aria-hidden />
        <div className="mx-auto h-1 w-2 bg-muted/50" aria-hidden />
        <div className="mt-0.5 truncate text-[0.58rem] leading-none text-muted">{pc || '—'}</div>
      </div>

      {/* chair with the person */}
      <div
        className={`relative mx-auto mt-1.5 grid size-7 place-items-center rounded-full text-[0.65rem] font-medium ring-2 ${
          person && !away ? `${RING[person.status]} bg-surface-2` : 'bg-transparent text-muted ring-border [ring-style:dashed]'
        }`}
      >
        {person && !away ? initials(person.fullName) : ''}
        {person && !away && <span aria-hidden className={`absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full border-2 border-surface ${DOT[person.status]}`} />}
      </div>
      <div className={`mt-0.5 truncate text-[0.7rem] leading-tight ${person ? (away ? 'font-medium opacity-60' : 'font-medium') : 'text-muted'}`}>
        {person ? person.fullName.split(' ')[0] : freeText}
      </div>
    </div>
  );
}
