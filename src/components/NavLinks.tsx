'use client';

import Link, { useLinkStatus } from 'next/link';
import { usePathname } from 'next/navigation';
import { motion } from 'motion/react';

// Shows at once that the press was noticed, even when the page itself needs a moment.
function Label({ text }: { text: string }) {
  const { pending } = useLinkStatus();
  return <span className={`relative ${pending ? 'nav-wait' : ''}`}>{text}</span>;
}

export default function NavLinks({ links, label }: { links: { href: string; text: string }[]; label: string }) {
  const path = usePathname();
  return (
    <nav aria-label={label} className="nav hidden lg:flex">
      {links.map((l) => {
        const on = path === l.href || path.startsWith(`${l.href}/`);
        return (
          <Link key={l.href} href={l.href} aria-current={on ? 'page' : undefined}>
            {on && <motion.span layoutId="nav-lamp" className="nav-lamp" transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
            <Label text={l.text} />
          </Link>
        );
      })}
    </nav>
  );
}
