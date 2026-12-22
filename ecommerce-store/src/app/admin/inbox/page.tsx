import { toggleMessage } from '@/actions/admin';
import { PageHead } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { dateTime } from '@/lib/format';

export const metadata = { title: 'Inbox' };

export default async function Inbox() {
  await requireStaff();
  const messages = await db.contactMessage.findMany({ orderBy: [{ handled: 'asc' }, { createdAt: 'desc' }], take: 200 });
  return (
    <>
      <PageHead title="Inbox" />
      {messages.length === 0 && <p className="panel py-12 text-center text-muted">Messages from your contact form will land here.</p>}
      <ul className="grid gap-4">
        {messages.map((m) => (
          <li key={m.id} className={`panel text-sm ${m.handled ? 'opacity-70' : ''}`}>
            <p className="font-semibold">{m.name} <a href={`mailto:${m.email}`} className="link ml-1 font-normal">{m.email}</a></p>
            <p className="text-muted">{dateTime(m.createdAt)}</p>
            <p className="mt-3 whitespace-pre-line">{m.message}</p>
            <ActionForm action={toggleMessage} className="mt-3"><input type="hidden" name="id" value={m.id} /><Submit className="btn-quiet" name="handled" value={m.handled ? '0' : '1'}>{m.handled ? 'Reopen' : 'Mark as done'}</Submit></ActionForm>
          </li>
        ))}
      </ul>
    </>
  );
}
