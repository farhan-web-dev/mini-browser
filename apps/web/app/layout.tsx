import type { Metadata } from 'next';
import './styles.css';

export const metadata: Metadata = {
  title: 'Small Web — Browser',
  description: 'A browser for a small web of community-written pages.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
