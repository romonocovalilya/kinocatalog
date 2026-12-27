import type { Metadata } from 'next';
import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import MediaSearch from '@/components/MediaSearch';

export const metadata: Metadata = {
  title: 'Найти медиа — Поиск фильмов и сериалов | KinoCatalog',
  description: 'Поиск фильмов и сериалов через API Кинопоиска с добавлением в личный каталог.',
};

async function SearchContent() {
  const session = await getSession();
  const userId = session?.userId || null;

  // Загружаем последние карточки из БД для стартового экрана и список ID фильмов пользователя
  const [popularMovies, userRecords] = await Promise.all([
    prisma.movie.findMany({
      orderBy: [{ id: 'desc' }],
      take: 16,
    }),
    userId
      ? prisma.userMovie.findMany({
          where: { userId },
          include: { movie: { select: { kinopoiskId: true } } },
        })
      : Promise.resolve([]),
  ]);

  const savedKinopoiskIds = userRecords.map((r) => r.movie.kinopoiskId);

  return (
    <MediaSearch
      initialMovies={popularMovies}
      savedKinopoiskIds={savedKinopoiskIds}
      isLoggedIn={Boolean(userId)}
    />
  );
}

export default function SearchPage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Загрузка поиска...</div>}>
      <SearchContent />
    </Suspense>
  );
}
