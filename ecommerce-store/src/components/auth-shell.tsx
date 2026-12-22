export function AuthShell({ title, children, footer }: { title: string; children: React.ReactNode; footer?: React.ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-5 pt-14">
      <h1 className="mb-6 text-3xl">{title}</h1>
      {children}
      {footer && <p className="mt-6 text-sm">{footer}</p>}
    </div>
  );
}
