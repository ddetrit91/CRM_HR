// Which row a form edits: the hidden "id" field; without it the form creates a new one.
// (A field, not action.bind(): a binding made while drawing hangs the page when browser scripts are off.)
// Anything that is not a row number becomes 0, which matches no row.
export function formId(data: FormData): number | null {
  const raw = data.get('id');
  if (raw === null) return null;
  const id = Number(raw);
  return Number.isInteger(id) && id > 0 ? id : 0;
}
