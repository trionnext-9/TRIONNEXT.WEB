import './globals.css';

import { type Metadata } from 'next';
import { IBM_Plex_Mono, IBM_Plex_Sans_Thai } from 'next/font/google';
import { type ReactNode } from 'react';

const sans = IBM_Plex_Sans_Thai({ subsets: ['thai', 'latin'], weight: ['400', '600'], variable: '--font-plex-thai' });
const mono = IBM_Plex_Mono({ subsets: ['latin'], weight: ['400', '600'], variable: '--font-plex-mono' });

export const metadata: Metadata = { title: 'Trion Next Admin', robots: { index: false } };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="th" className={`${sans.variable} ${mono.variable}`}>
      <body className="min-h-dvh">{children}</body>
    </html>
  );
}
