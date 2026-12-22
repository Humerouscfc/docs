'use client';

import { createContext, startTransition, useActionState, useContext, type ReactNode } from 'react';
import type { FormState } from '@/lib/action';

const Pending = createContext(false);

export function ActionForm({
  action,
  children,
  className,
  confirm: question,
  after,
}: {
  action: (state: FormState, form: FormData) => Promise<FormState>;
  children: ReactNode;
  className?: string;
  /** Asks before submitting. */
  confirm?: string;
  /** Shown next to the success message. */
  after?: ReactNode;
}) {
  const [state, run, pending] = useActionState(action, {});
  return (
    <form
      action={run}
      className={className}
      // React clears uncontrolled fields after a form action, which would wipe input on a validation error.
      onSubmit={(event) => {
        event.preventDefault();
        if (question && !window.confirm(question)) return;
        const data = new FormData(event.currentTarget, (event.nativeEvent as SubmitEvent).submitter);
        startTransition(() => run(data));
      }}
    >
      <Pending value={pending}>{children}</Pending>
      <div aria-live="polite" className="empty:hidden">
        {state.error && !pending && <p className="mt-3 text-sm font-medium text-bad">{state.error}</p>}
        {state.ok && !pending && (
          <p className="mt-3 text-sm font-medium text-good">
            {state.ok} {after}
          </p>
        )}
      </div>
    </form>
  );
}

export function Submit({ children, className = 'btn', name, value, disabled }: { children: ReactNode; className?: string; name?: string; value?: string; disabled?: boolean }) {
  const pending = useContext(Pending);
  return (
    <button type="submit" className={className} name={name} value={value} disabled={pending || disabled} aria-busy={pending}>
      {children}
    </button>
  );
}

/** Submits the enclosing form as soon as a choice inside it changes. */
export function AutoSubmit({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div className={className} onChange={(event) => (event.target as unknown as HTMLInputElement).form?.requestSubmit()}>
      {children}
    </div>
  );
}
