import Link from 'next/link';

export default function NotFound() {
  return (
    <main className="wrap grid min-h-[70vh] place-content-center gap-4 text-center">
      <h1>We could not find that page</h1>
      <p className="text-muted">It may have moved or sold through.</p>
      <Link href="/products" className="btn mx-auto">See all products</Link>
    </main>
  );
}
