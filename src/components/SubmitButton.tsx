'use client';

import { useFormStatus } from 'react-dom';

// A form button that shows it is working and cannot be pressed twice.
export default function SubmitButton({ className = 'btn btn-primary', ...rest }: React.ComponentProps<'button'>) {
  const { pending } = useFormStatus();
  return <button {...rest} className={className} disabled={pending || rest.disabled} aria-busy={pending} />;
}
