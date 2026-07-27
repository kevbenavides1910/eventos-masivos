import type { Metadata } from 'next';
import { Geist, Playfair_Display } from 'next/font/google';
import '@/styles/globals.css';
import { Providers } from '@/components/providers/providers';
const geist = Geist({ subsets: ['latin'], variable: '--font-geist' });
const display = Playfair_Display({ subsets: ['latin'], variable: '--font-display' });
export const metadata: Metadata = { title: 'Eventos Alfa', description: 'Operación de talento para eventos' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) { return <html lang="es" suppressHydrationWarning><body className={`${geist.variable} ${display.variable} min-h-screen font-[family-name:var(--font-geist)]`}><Providers>{children}</Providers></body></html>; }


