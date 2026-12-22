import Link from 'next/link';
import { register } from '@/actions/account';
import { AuthShell } from '@/components/auth-shell';
import { ActionForm, Submit } from '@/components/form';

export const metadata = { title: 'Create an account' };

export default async function Register({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const { next } = await searchParams;
  return (
    <AuthShell title="Create an account" footer={<>Already have one? <Link className="link" href="/login">Sign in</Link></>}>
      <ActionForm action={register} className="grid gap-4">
        <input type="hidden" name="next" value={next ?? ''} />
        <label className="field">Name<input name="name" className="input" required autoComplete="name" /></label>
        <label className="field">Email<input name="email" type="email" className="input" required autoComplete="email" /></label>
        <label className="field"><span>Password <span className="text-muted">(10 characters or more)</span></span><input name="password" type="password" minLength={10} className="input" required autoComplete="new-password" /></label>
        <label className="check"><input type="checkbox" name="subscribe" />Email me about new products</label>
        <Submit className="btn h-12">Create account</Submit>
      </ActionForm>
    </AuthShell>
  );
}
