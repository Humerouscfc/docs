import { saveSettings } from '@/actions/admin';
import { ActionForm, Submit } from '@/components/form';
import { ImageField } from '@/components/image-field';
import { SettingsHead } from '@/components/settings-tabs';
import { requireOwner } from '@/lib/auth';
import { CURRENCIES } from '@/lib/format';
import { getSettings } from '@/lib/settings';

export const metadata = { title: 'Settings' };

export default async function Settings() {
  await requireOwner();
  const s = await getSettings();
  return (
    <>
      <SettingsHead current="Store" />
      <ActionForm action={saveSettings} className="grid max-w-3xl grid-cols-1 gap-5">
        <section className="panel grid gap-4 sm:grid-cols-2">
          <label className="field">Store name<input name="storeName" className="input" defaultValue={s.storeName} required /></label>
          <label className="field">Tagline<input name="tagline" className="input" defaultValue={s.tagline} /></label>
          <label className="field">Contact email<input name="contactEmail" type="email" className="input" defaultValue={s.contactEmail} placeholder="Gets contact form messages" /></label>
          <label className="field">Currency<select name="currency" className="input" defaultValue={s.currency}>{CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></label>
          <label className="field">Warn when stock reaches<input name="lowStockThreshold" type="number" min={0} className="input" defaultValue={s.lowStockThreshold} /></label>
          <p className="self-end text-sm text-muted">Changing currency relabels prices. It does not convert them.</p>
        </section>
        <section className="panel grid gap-4">
          <h2 className="text-base">Look</h2>
          <label className="field">Announcement bar<input name="announcement" className="input" defaultValue={s.announcement} placeholder="Leave empty to hide it" /></label>
          <label className="field">Home page headline<input name="heroTitle" className="input" defaultValue={s.heroTitle} /></label>
          <label className="field">Home page text<input name="heroText" className="input" defaultValue={s.heroText} /></label>
          <ImageField name="heroImageUrl" label="Home page image" value={s.heroImageUrl} />
          <label className="field">Button color<input name="accentColor" type="color" className="input h-11 w-24 p-1" defaultValue={s.accentColor} /></label>
        </section>
        <Submit className="btn justify-self-start">Save settings</Submit>
      </ActionForm>
    </>
  );
}
