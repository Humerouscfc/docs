import { issueGiftCard, toggleGiftCard } from '@/actions/admin';
import { PageHead, Table } from '@/components/admin';
import { ActionForm, Submit } from '@/components/form';
import { Badge } from '@/components/status';
import { requireStaff } from '@/lib/auth';
import { db } from '@/lib/db';
import { date, money } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Gift cards' };

export default async function GiftCards() {
  await requireStaff();
  const [cards, { currency }] = await Promise.all([db.giftCard.findMany({ orderBy: { createdAt: 'desc' }, take: 200 }), getSettings()]);
  return (
    <>
      <PageHead title="Gift cards" />
      <ActionForm action={issueGiftCard} className="panel mb-5">
        <h2 className="mb-4 text-base">Issue a gift card</h2>
        <div className="grid items-end gap-3 sm:grid-cols-[7rem_1fr_1fr_10rem_auto]">
          <label className="field">Amount<input name="amount" inputMode="decimal" className="input" required /></label>
          <label className="field">Email it to<input name="email" type="email" className="input" placeholder="Optional" /></label>
          <label className="field">Private note<input name="note" className="input" placeholder="Optional" /></label>
          <label className="field">Expires<input name="expiresAt" type="date" className="input" /></label>
          <Submit className="btn min-h-11">Issue</Submit>
        </div>
      </ActionForm>
      <Table head={['Code', 'Balance', 'For', 'Issued', '', '']} empty="No gift cards yet.">
        {cards.map((c) => (
          <tr key={c.id}>
            <td className="whitespace-nowrap font-mono">{c.code}</td>
            <td className="tabular-nums">{money(c.balance, currency)} <span className="text-muted">of {money(c.initialBalance, currency)}</span></td>
            <td>{c.recipientEmail}<span className="block text-muted">{c.note}</span></td>
            <td className="whitespace-nowrap">{date(c.createdAt)}{c.expiresAt && <span className="block text-muted">Expires {date(c.expiresAt)}</span>}</td>
            <td><Badge tone={c.active ? 'good' : 'plain'}>{c.active ? 'Active' : 'Off'}</Badge></td>
            <td className="text-right"><ActionForm action={toggleGiftCard}><input type="hidden" name="id" value={c.id} /><Submit className="link" name="active" value={c.active ? '0' : '1'}>{c.active ? 'Turn off' : 'Turn on'}</Submit></ActionForm></td>
          </tr>
        ))}
      </Table>
    </>
  );
}
