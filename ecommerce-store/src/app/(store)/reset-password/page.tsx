import { resetPassword } from '@/actions/account';
import { AuthShell } from '@/components/auth-shell';
import { ActionForm, Submit } from '@/components/form';

export const metadata = { title: 'Choose a new password', referrer: 'no-referrer' as const };

export default async function Reset({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <AuthShell title="Choose a new password">
      <ActionForm action={resetPassword} className="grid gap-4">
        <input type="hidden" name="token" value={token ?? ''} />
        <label className="field"><span>New password <span className="text-muted">(10 characters or more)</span></span><input name="password" type="password" minLength={10} className="input" required autoComplete="new-password" /></label>
        <Submit className="btn h-12">Save password</Submit>
      </ActionForm>
    </AuthShell>
  );
}
