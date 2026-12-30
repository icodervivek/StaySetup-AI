import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Roomnexa | StaySetup AI',
  description: 'Modern hotel onboarding workspace for Roomnexa',
  icons: {
    icon: '/icon.svg',
    shortcut: '/icon.svg',
    apple: '/icon.svg'
  }
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
