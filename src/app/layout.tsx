import type { Metadata } from 'next';
import './globals.css';
import { AppChrome } from '@/components/layout/app-chrome';

export const metadata: Metadata = {
  title: 'QA Intelligence',
  description: 'Local-first QA intelligence powered by Ollama',
};

const themeInitScript = `
(function(){try{
  var ls = localStorage.getItem('qa-theme');
  var sys = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  var dark = ls === 'dark' || (!ls && sys);
  if (dark) document.documentElement.classList.add('dark');
}catch(e){}})();
`.trim();

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className="min-h-screen bg-background text-foreground antialiased">
        <AppChrome>{children}</AppChrome>
      </body>
    </html>
  );
}
