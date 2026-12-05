import type { Metadata } from 'next';
import { Plus_Jakarta_Sans, JetBrains_Mono } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jakarta',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-jetbrains',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'RPT // Relational Perspective Training',
  description:
    'Cognitive flexibility, Fronto-Parietal Network spatial mapping, and spontaneous perspective-taking trainer.',
  openGraph: {
    title: 'RPT // Relational Perspective Training',
    description:
      'Cognitive flexibility, Fronto-Parietal Network spatial mapping, and spontaneous perspective-taking trainer.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'RPT // Relational Perspective Training',
    description:
      'Cognitive flexibility, Fronto-Parietal Network spatial mapping, and spontaneous perspective-taking trainer.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${plusJakarta.variable} ${jetbrainsMono.variable} dark`}>
      <body className="min-h-screen bg-[#090d16] text-slate-200 selection:bg-cyan-500/30 selection:text-cyan-100" suppressHydrationWarning>
        {children}
      </body>
    </html>
  );
}
