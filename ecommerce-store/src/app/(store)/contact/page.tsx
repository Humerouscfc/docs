import { sendContactMessage } from '@/actions/shop';
import { AuthShell } from '@/components/auth-shell';
import { ActionForm, Submit } from '@/components/form';

export const metadata = { title: 'Contact' };

export default function Contact() {
  return (
    <AuthShell title="Contact us">
      <p className="mb-6 text-muted">Asking about an order? Include its number so we can find it quickly.</p>
      <ActionForm action={sendContactMessage} className="grid gap-4">
        <label className="field">Name<input name="name" className="input" required autoComplete="name" /></label>
        <label className="field">Email<input name="email" type="email" className="input" required autoComplete="email" /></label>
        <label className="field">Message<textarea name="message" rows={6} className="input" required /></label>
        <Submit className="btn h-12">Send message</Submit>
      </ActionForm>
    </AuthShell>
  );
}
