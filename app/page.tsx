import type { Metadata } from 'next';
import { Suspense } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Sparkles } from 'lucide-react';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import MovieCatalog from '@/components/MovieCatalog';

export const metadata: Metadata = {
  title: 'KinoCatalog — Каталог и поиск фильмов и сериалов',
  description: 'Ваш личный каталог добавленных фильмов и сериалов с умными рекомендациями по жанрам.',
};

// Идентификаторы стартовой подборки популярных фильмов для неавторизованных гостей
const POPULAR_KP_IDS = [
  301, 447301, 258687, 464963, 404900, 326,
  435, 535341, 42664, 1143242, 79848, 685246,
];

async function HomeContent() {
  const session = await getSession();
  const userId = session?.userId || null;

  // Для гостя выводим стартовую подборку популярных фильмов
  if (!userId) {
    const popularMovies = await prisma.movie.findMany({
      where: {
        kinopoiskId: { in: POPULAR_KP_IDS },
      },
      orderBy: [{ ratingKp: 'desc' }, { id: 'asc' }],
    });
    return <MovieCatalog key="guest" initialMovies={popularMovies} isGuest={true} />;
  }

  // Загружаем все записи пользователя для отображения каталога и расчёта рекомендаций
  const allUserRecords = await prisma.userMovie.findMany({
    where: { userId },
    include: { movie: true },
    orderBy: { updatedAt: 'desc' },
  });

  // В основном каталоге показываем только карточки со статусом CATALOG
  const userCatalogMovies = allUserRecords
    .filter((item) => item.status === 'CATALOG')
    .map((item) => item.movie);

  // Подсчитываем частоту жанров во всех фильмах пользователя
  const genreFrequency: Record<string, number> = {};
  for (const rec of allUserRecords) {
    if (!rec.movie.genres) continue;
    rec.movie.genres
      .split(',')
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean)
      .forEach((g) => {
        genreFrequency[g] = (genreFrequency[g] || 0) + 1;
      });
  }

  // Определяем любимый жанр и подбираем до 4 ещё не добавленных фильмов этого жанра
  const topGenreEntry = Object.entries(genreFrequency).sort((a, b) => b[1] - a[1])[0];
  const favoriteGenre = topGenreEntry ? topGenreEntry[0] : null;
  const userMovieIds = allUserRecords.map((r) => r.movieId);

  let recommendedMovies: typeof userCatalogMovies = [];
  if (favoriteGenre) {
    const candidates = await prisma.movie.findMany({
      where: {
        id: { notIn: userMovieIds },
      },
      orderBy: [{ ratingKp: 'desc' }],
    });
    recommendedMovies = candidates
      .filter((m) => (m.genres || '').toLowerCase().includes(favoriteGenre))
      .slice(0, 4);
  }

  return (
    <div className="space-y-12">
      <MovieCatalog
        key={`user-${userId}`}
        initialMovies={userCatalogMovies}
        isGuest={false}
      />

      {/* Блок персональных рекомендаций на основе любимого жанра */}
      {favoriteGenre && recommendedMovies.length > 0 && (
        <section className="space-y-4 pt-8 border-t border-gray-200 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="text-xl font-bold text-gray-900 dark:text-white
                flex items-center gap-2"
            >
              <Sparkles className="w-5 h-5 text-orange-500" />
              <span>
                Рекомендуем вам (любимый жанр:{' '}
                <span className="text-orange-600 dark:text-orange-400 capitalize">
                  {favoriteGenre}
                </span>
                )
              </span>
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
            {recommendedMovies.map((movie) => (
              <Link
                key={movie.id}
                href={'/movies/' + movie.id}
                className="bg-white dark:bg-slate-900 border border-gray-200
                  dark:border-slate-800 rounded-xl overflow-hidden shadow-sm
                  hover:border-orange-500 transition-all flex flex-col"
              >
                {movie.posterUrl && movie.posterUrl.startsWith('http') ? (
                  <div className="relative w-full h-64 bg-gray-200 dark:bg-slate-800">
                    <Image
                      src={movie.posterUrl}
                      alt={movie.title}
                      fill
                      sizes="(max-width: 640px) 100vw, 25vw"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div
                    className="w-full h-64 bg-gray-200 dark:bg-slate-800
                      flex items-center justify-center text-gray-400"
                  >
                    Нет постера
                  </div>
                )}

                <div className="p-4 space-y-1">
                  <span
                    className="text-xs font-semibold
                      text-orange-600 dark:text-orange-500 uppercase"
                  >
                    {movie.type === 'TV_SERIES' ? 'Сериал' : 'Фильм'}
                  </span>
                  <h3 className="font-bold text-base text-gray-900 dark:text-slate-100 line-clamp-1">
                    {movie.title}
                  </h3>
                  {movie.ratingKp && (
                    <p className="text-xs text-gray-500 dark:text-slate-400">
                      Рейтинг КП:{' '}
                      <span className="font-bold text-orange-500">{movie.ratingKp}</span>
                    </p>
                  )}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Загрузка каталога...</div>}>
      <HomeContent />
    </Suspense>
  );
}
