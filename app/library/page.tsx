import type { Metadata } from 'next';
import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import LibraryTabs from '@/components/LibraryTabs';

export const metadata: Metadata = {
  title: 'Моя библиотека фильмов и сериалов — KinoCatalog',
  description: 'Управляйте списком запланированных, просмотренных фильмов и личными папками.',
};

async function LibraryContent() {
  // Доступ только для авторизованных пользователей
  const session = await getSession();
  if (!session) {
    redirect('/login');
  }

  // Загружаем все записи библиотеки и пользовательские папки с фильмами
  const [items, folders] = await Promise.all([
    prisma.userMovie.findMany({
      where: { userId: session.userId },
      include: {
        movie: {
          select: { id: true, title: true, type: true, year: true, posterUrl: true },
        },
      },
      orderBy: { updatedAt: 'desc' },
    }),
    prisma.folder.findMany({
      where: { userId: session.userId },
      include: {
        movies: {
          include: {
            movie: {
              select: { id: true, title: true, type: true, year: true, posterUrl: true },
            },
          },
        },
      },
      orderBy: { createdAt: 'asc' },
    }),
  ]);

  return <LibraryTabs items={items} initialFolders={folders} />;
}

export default function LibraryPage() {
  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
        Моя библиотека
      </h1>
      <Suspense fallback={<div className="text-center py-12 text-gray-400">Загрузка библиотеки...</div>}>
        <LibraryContent />
      </Suspense>
    </div>
  );
}
