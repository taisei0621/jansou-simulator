import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'フリー雀荘体験シミュレーター',
  description: '入店から対局・精算まで体験できるフリー雀荘シミュレーションWebアプリ',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="min-h-screen antialiased selection:bg-amber-500/30 selection:text-amber-100">
        {children}
      </body>
    </html>
  );
}
