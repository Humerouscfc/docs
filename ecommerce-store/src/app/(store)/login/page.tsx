import Link from 'next/link';
import { login } from '@/actions/account';
import { AuthShell } from '@/components/auth-shell';
import { ActionForm, Submit } from '@/components/form';

export const metadata = { title: 'Sign in' };

export default async function Login({ searchParams }: { searchParams: Promise<{ next?: string; reset?: string }> }) {
  const { next, reset } = await searchParams;
  return (
    <AuthShell title="Sign in" footer={<>New here? <Link className="link" href={next ? `/register?next=${encodeURIComponent(next)}` : '/register'}>Create an account</Link></>}>
      {reset && <p className="mb-5 font-medium text-good">Password changed. Sign in with your new one.</p>}
      <ActionForm action={login} className="grid gap-4">
        <input type="hidden" name="next" value={next ?? ''} />
        <label className="field">Email<input name="email" type="email" className="input" required autoComplete="email" /></label>
        <label className="field">Password<input name="password" type="password" className="input" required autoComplete="current-password" /></label>
        <Submit className="btn h-12">Sign in</Submit>
        <Link href="/forgot-password" className="link text-sm">Forgot your password?</Link>
      </ActionForm>
    </AuthShell>
  );
}
