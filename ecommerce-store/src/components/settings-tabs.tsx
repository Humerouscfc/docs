import { PageHead, Tabs } from './admin';

export function SettingsHead({ current }: { current: 'Store' | 'Shipping' | 'Taxes' | 'Staff and email' }) {
  return (
    <>
      <PageHead title="Settings" />
      <Tabs current={current} items={[
        { href: '/admin/settings', label: 'Store' },
        { href: '/admin/settings/shipping', label: 'Shipping' },
        { href: '/admin/settings/taxes', label: 'Taxes' },
        { href: '/admin/settings/staff', label: 'Staff and email' },
      ]} />
    </>
  );
}
