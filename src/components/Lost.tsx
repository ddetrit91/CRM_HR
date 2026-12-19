import Avatar from './Avatar';

// A greyed-out person, what happened and where to go next.
export default function Lost({ title, text, children }: { title: string; text: string; children: React.ReactNode }) {
  return (
    <section className="mx-auto max-w-xl space-y-6 py-16">
      <Avatar id={5} status="off" className="size-24" />
      <div>
        <h1 className="title">{title}</h1>
        <p className="lead">{text}</p>
      </div>
      <div className="flex flex-wrap gap-3">{children}</div>
    </section>
  );
}
