import type { Metadata } from 'next';
import type { CSSProperties } from 'react';
import { appUrl, getSettings } from '@/lib/settings';
import './globals.css';

// Settings live in the database, so nothing under this layout may be frozen at build time.
export const dynamic = 'force-dynamic';

export async function generateMetadata(): Promise<Metadata> {
  const { storeName, tagline } = await getSettings();
  return {
    metadataBase: new URL(appUrl()),
    title: { default: tagline ? `${storeName}: ${tagline}` : storeName, template: `%s | ${storeName}` },
    description: tagline,
    openGraph: { siteName: storeName, type: 'website' },
  };
}

function inkOn(hex: string) {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.18 ? '#161a24' : '#ffffff';
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { accentColor } = await getSettings();
  return (
    <html lang="en" style={{ '--accent': accentColor, '--on-accent': inkOn(accentColor) } as CSSProperties}>
      <body>{children}</body>
    </html>
  );
}
