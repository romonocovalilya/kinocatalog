import type { Metadata } from 'next';
import { Suspense } from 'react';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { redirect } from 'next/navigation';
import AdminCharts from '@/components/AdminCharts';

export const metadata: Metadata = {
  title: 'Панель администратора и аналитика — KinoCatalog',
  description: 'Статистика пользователей, базы фильмов, отзывов и графики популярности контента.',
};

async function AdminContent() {
  // Проверяем права администратора через JWT-сессию
  const session = await getSession();
  if (!session || session.role !== 'ADMIN') {
    redirect('/login');
  }

  // Параллельно собираем общие счётчики и данные для графиков
  const [
    usersCount,
    moviesCount,
    reviewsCount,
    catalogCount,
    plannedCount,
    watchedCount,
    allUserMovies,
    topMovies,
  ] = await Promise.all([
    prisma.user.count(),
    prisma.movie.count(),
    prisma.review.count(),
    prisma.userMovie.count({ where: { status: 'CATALOG' } }),
    prisma.userMovie.count({ where: { status: 'PLANNED' } }),
    prisma.userMovie.count({ where: { status: 'WATCHED' } }),
    prisma.userMovie.findMany({
      include: { movie: { select: { genres: true } } },
    }),
    prisma.movie.findMany({
      take: 10,
      include: { _count: { select: { inLibraries: true, reviews: true } } },
      orderBy: [{ inLibraries: { _count: 'desc' } }, { ratingKp: 'desc' }],
    }),
  ]);

  // Агрегируем популярность жанров по всем пользовательским каталогам
  const genreMap: Record<string, number> = {};
  for (const item of allUserMovies) {
    if (!item.movie.genres) continue;
    item.movie.genres
      .split(',')
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean)
      .forEach((g) => {
        const label = g.charAt(0).toUpperCase() + g.slice(1);
        genreMap[label] = (genreMap[label] || 0) + 1;
      });
  }

  const genreStats = Object.entries(genreMap)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 7);

  const statusStats = [
    { name: 'В каталоге', value: catalogCount },
    { name: 'Буду смотреть', value: plannedCount },
    { name: 'Просмотрено', value: watchedCount },
  ];

  return (
    <div className="space-y-8">
      {/* Сводные карточки статистики */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div
          className="p-4 bg-white dark:bg-slate-900
            border border-gray-200 dark:border-slate-800 rounded-xl"
        >
          <p className="text-sm text-gray-500 dark:text-slate-400">Пользователей</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{usersCount}</p>
        </div>

        <div
          className="p-4 bg-white dark:bg-slate-900
            border border-gray-200 dark:border-slate-800 rounded-xl"
        >
          <p className="text-sm text-gray-500 dark:text-slate-400">Фильмов в БД</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{moviesCount}</p>
        </div>

        <div
          className="p-4 bg-white dark:bg-slate-900
            border border-gray-200 dark:border-slate-800 rounded-xl"
        >
          <p className="text-sm text-gray-500 dark:text-slate-400">Отзывов на сайте</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{reviewsCount}</p>
        </div>

        <div
          className="p-4 bg-white dark:bg-slate-900
            border border-gray-200 dark:border-slate-800 rounded-xl"
        >
          <p className="text-sm text-gray-500 dark:text-slate-400">Просмотрено</p>
          <p className="text-2xl font-bold text-gray-900 dark:text-white mt-1">{watchedCount}</p>
        </div>
      </div>

      {/* Интерактивные графики Recharts */}
      <AdminCharts genreStats={genreStats} statusStats={statusStats} />

      {/* Таблица самых востребованных фильмов и сериалов */}
      <div
        className="bg-white dark:bg-slate-900
          border border-gray-200 dark:border-slate-800
          rounded-xl p-6 overflow-x-auto"
      >
        <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4">
          Популярные фильмы и сериалы в каталоге
        </h2>
        <table className="w-full text-left border-collapse text-sm">
          <thead>
            <tr
              className="border-b border-gray-200 dark:border-slate-800
                text-gray-500 dark:text-slate-400"
            >
              <th className="py-2 pr-3">Название</th>
              <th className="py-2 pr-3">Тип</th>
              <th className="py-2 pr-3">Жанры</th>
              <th className="py-2 pr-3">В библиотеках</th>
              <th className="py-2">Отзывов</th>
            </tr>
          </thead>
          <tbody>
            {topMovies.map((m) => (
              <tr
                key={m.id}
                className="border-b border-gray-100 dark:border-slate-800/60 last:border-0"
              >
                <td className="py-2.5 pr-3 font-medium">{m.title}</td>
                <td className="py-2.5 pr-3">{m.type === 'TV_SERIES' ? 'Сериал' : 'Фильм'}</td>
                <td className="py-2.5 pr-3 text-gray-500 dark:text-slate-400">{m.genres || '-'}</td>
                <td className="py-2.5 pr-3">{m._count.inLibraries}</td>
                <td className="py-2.5">{m._count.reviews}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <div className="space-y-8">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
        Панель администратора и аналитика
      </h1>
      <Suspense fallback={<div className="text-center py-12 text-gray-400">Загрузка аналитики...</div>}>
        <AdminContent />
      </Suspense>
    </div>
  );
}
