// Desks in the order people read them: by the number in the label, then by text.
// (Sorted here because SQLite and Postgres turn a text label into a number differently.)
type Labelled = Record<string, unknown>;

export function byLabel(a: Labelled, b: Labelled): number {
  const [x, y] = [String(a.label), String(b.label)];
  return (parseInt(x, 10) || 0) - (parseInt(y, 10) || 0) || x.localeCompare(y);
}
