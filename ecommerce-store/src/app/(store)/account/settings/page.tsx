import { changePassword, updateProfile } from '@/actions/account';
import { ActionForm, Submit } from '@/components/form';
import { requireUser } from '@/lib/auth';

export const metadata = { title: 'Account settings' };

export default async function AccountSettings() {
  const user = await requireUser('/account/settings');
  return (
    <div className="max-w-md">
      <h1 className="mb-6">Settings</h1>
      <ActionForm action={updateProfile} className="grid gap-4">
        <label className="field">Name<input name="name" className="input" defaultValue={user.name} required /></label>
        <label className="field">Email<input className="input" value={user.email} disabled readOnly /></label>
        <label className="check"><input type="checkbox" name="subscribe" defaultChecked={user.acceptsMarketing} />Email me about new products</label>
        <Submit className="btn justify-self-start">Save</Submit>
      </ActionForm>
      <h2 className="mb-4 mt-12 text-xl">Change password</h2>
      <ActionForm action={changePassword} className="grid gap-4">
        <label className="field">Current password<input name="current" type="password" className="input" required autoComplete="current-password" /></label>
        <label className="field">New password<input name="password" type="password" minLength={10} className="input" required autoComplete="new-password" /></label>
        <Submit className="btn justify-self-start">Change password</Submit>
      </ActionForm>
    </div>
  );
}
