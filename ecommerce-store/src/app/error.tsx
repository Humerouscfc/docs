'use client';

export default function ErrorPage({ reset }: { reset: () => void }) {
  return (
    <main className="wrap grid min-h-[70vh] place-content-center gap-4 text-center">
      <h1>Something went wrong on our side</h1>
      <p className="text-muted">Nothing you entered has been charged or lost. Please try again.</p>
      <button className="btn mx-auto" onClick={reset}>Try again</button>
    </main>
  );
}
