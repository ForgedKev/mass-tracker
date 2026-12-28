import type { Metadata, Viewport } from 'next';
import './globals.css';
import { TrackerProvider } from '@/context/TrackerContext';

export const metadata: Metadata = {
  title: 'Mass Tracker — Strength, Cardio & Body Comp',
  description:
    'Mobile-first strength workouts, StairMaster & run cardio, body composition, nutrition, and progress photo tracker synced with Supabase.',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'Mass Tracker',
  },
  icons: {
    icon: [
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { url: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 5,
  viewportFit: 'cover',
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#090C10' },
    { media: '(prefers-color-scheme: light)', color: '#F1F5F9' },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="min-h-screen bg-canvas text-primary antialiased selection:bg-lime-400 selection:text-slate-950">
        <TrackerProvider>{children}</TrackerProvider>
      </body>
    </html>
  );
}
