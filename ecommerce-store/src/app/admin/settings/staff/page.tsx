import { addStaff, removeStaff } from '@/actions/admin';
import { Table } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { SettingsHead } from '@/components/settings-tabs';
import { requireOwner } from '@/lib/auth';
import { db } from '@/lib/db';
import { dateTime } from '@/lib/format';

export const metadata = { title: 'Staff and email' };

export default async function Staff() {
  const owner = await requireOwner();
  const [staff, emails] = await Promise.all([db.user.findMany({ where: { role: { not: 'CUSTOMER' } }, orderBy: { createdAt: 'asc' } }), db.emailLog.findMany({ orderBy: { createdAt: 'desc' }, take: 25 })]);
  return (
    <>
      <SettingsHead current="Staff and email" />
      <div className="grid max-w-3xl grid-cols-1 gap-5">
        <Table head={['Name', 'Email', 'Access', '']} empty="">
          {staff.map((s) => (
            <tr key={s.id}><td>{s.name}</td><td>{s.email}</td><td>{s.role === 'OWNER' ? 'Owner, everything' : 'Staff, no settings'}</td>
              <td className="text-right">{s.id !== owner.id && <ActionForm action={removeStaff} confirm={`Remove ${s.name}’s access?`}><input type="hidden" name="id" value={s.id} /><Submit className="link-bad">Remove</Submit></ActionForm>}</td></tr>
          ))}
        </Table>
        <ActionForm action={addStaff} className="panel">
          <h2 className="mb-4 text-base">Add someone</h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field">Name<input name="name" className="input" required /></label>
            <label className="field">Email<input name="email" type="email" className="input" required /></label>
            <label className="field">First password<input name="password" type="password" minLength={10} className="input" required autoComplete="new-password" /></label>
            <label className="field">Access<select name="role" className="input"><option value="STAFF">Staff, no settings</option><option value="OWNER">Owner, everything</option></select></label>
          </div>
          <Submit className="btn mt-4">Add</Submit>
        </ActionForm>
        <h2 className="mt-4 text-lg">Recent emails</h2>
        <Table head={['To', 'Subject', 'When', 'Result']} empty="No emails yet.">
          {emails.map((e) => <tr key={e.id}><td>{e.to}</td><td>{e.subject}</td><td className="whitespace-nowrap">{dateTime(e.createdAt)}</td><td className={e.status === 'Sent' ? '' : 'text-bad'}>{e.status}</td></tr>)}
        </Table>
      </div>
    </>
  );
}
