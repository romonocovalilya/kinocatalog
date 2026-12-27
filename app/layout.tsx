import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';
import Navbar from '@/components/Navbar';
import Link from 'next/link';
import { Film } from 'lucide-react';
import { Suspense } from 'react';

const inter = Inter({
  subsets: ['latin', 'cyrillic'],
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'KinoCatalog — Каталог фильмов и сериалов',
  description: 'Командный учебный проект на Next.js, PostgreSQL и Prisma для поиска фильмов и ведения библиотеки.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ru" suppressHydrationWarning className={inter.className}>
      <body
        className="bg-gray-50 text-gray-900
          dark:bg-slate-950 dark:text-slate-100
          min-h-screen flex flex-col transition-colors duration-200"
      >
        {/* Шапка сайта с логотипом и навигацией */}
        <header
          className="bg-white dark:bg-slate-900
            border-b border-gray-200 dark:border-slate-800
            sticky top-0 z-30"
        >
          <div className="max-w-6xl mx-auto px-4 min-h-16 py-2 flex items-center justify-between gap-2">
            <Link
              href="/"
              className="flex items-center gap-2 text-xl font-bold
                text-orange-600 dark:text-orange-500 min-h-[44px]"
            >
              <Film className="w-6 h-6" />
              <span>KinoCatalog</span>
            </Link>

            <Suspense fallback={<div className="w-40 h-11" />}>
              <Navbar />
            </Suspense>
          </div>
        </header>

        {/* Основной контент страницы */}
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8">
          {children}
        </main>

        {/* Подвал сайта */}
        <footer
          className="bg-white dark:bg-slate-900
            border-t border-gray-200 dark:border-slate-800
            py-6 text-center text-sm text-gray-500 dark:text-slate-400"
        >
          © 2026 KinoCatalog — Учебный проект (УП.01) • Kinopoisk API Unofficial
        </footer>
      </body>
    </html>
  );
}
