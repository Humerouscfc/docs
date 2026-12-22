import { requestReset } from '@/actions/account';
import { AuthShell } from '@/components/auth-shell';
import { ActionForm, Submit } from '@/components/form';

export const metadata = { title: 'Forgot password' };

export default function Forgot() {
  return (
    <AuthShell title="Reset your password">
      <ActionForm action={requestReset} className="grid gap-4">
        <label className="field">Email<input name="email" type="email" className="input" required autoComplete="email" /></label>
        <Submit className="btn h-12">Email me a link</Submit>
      </ActionForm>
    </AuthShell>
  );
}
