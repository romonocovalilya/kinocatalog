import type { Metadata } from 'next';
import { Suspense } from 'react';
import Image from 'next/image';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { notFound } from 'next/navigation';
import MovieActionsAndReviews from '@/components/MovieActionsAndReviews';
import SequelsAndPrequels from '@/components/SequelsAndPrequels';
import TrailerPlayer, { type VideoItem } from '@/components/TrailerPlayer';
import SimilarMovies, { type SimilarItem } from '@/components/SimilarMovies';

const KP_HOST = 'https://kinopoiskapiunofficial.tech';

// Генерация динамических SEO-метатегов для страницы конкретного фильма
export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const movieId = Number(id);
  const movie = !isNaN(movieId)
    ? await prisma.movie.findUnique({ where: { id: movieId } })
    : null;

  if (!movie) {
    return {
      title: 'Фильм не найден в каталоге — KinoCatalog',
      description: 'Запрашиваемая карточка фильма отсутствует в базе данных.',
    };
  }

  const rawTitle = `${movie.title} — отзывы и рейтинг | KinoCatalog`;
  return {
    title: rawTitle.slice(0, 60),
    description: (
      movie.description || `Подробная информация, рейтинг и отзывы зрителей о «${movie.title}».`
    ).slice(0, 160),
  };
}

interface RelatedItem {
  filmId: number;
  nameRu?: string;
  nameOriginal?: string;
  posterUrlPreview?: string;
  relationType?: string;
}

// Параллельная загрузка сиквелов, трейлеров и похожих фильмов из API Кинопоиска с кешированием на 24 часа
async function fetchKpExtra(kinopoiskId: number): Promise<{
  related: RelatedItem[];
  videos: VideoItem[];
  similars: SimilarItem[];
}> {
  const apiKey = process.env.KINOPOISK_API_KEY;
  if (!apiKey || kinopoiskId >= 900000000) {
    return { related: [], videos: [], similars: [] };
  }

  const headers = {
    'X-API-KEY': apiKey,
    'Content-Type': 'application/json',
  };

  const sequelsUrl = [KP_HOST, 'api', 'v2.1', 'films', String(kinopoiskId), 'sequels_and_prequels'].join('/');
  const videosUrl = [KP_HOST, 'api', 'v2.2', 'films', String(kinopoiskId), 'videos'].join('/');
  const similarsUrl = [KP_HOST, 'api', 'v2.2', 'films', String(kinopoiskId), 'similars'].join('/');

  const [relRes, vidRes, simRes] = await Promise.allSettled([
    fetch(sequelsUrl, {
      headers,
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4000),
    }),
    fetch(videosUrl, {
      headers,
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4000),
    }),
    fetch(similarsUrl, {
      headers,
      next: { revalidate: 86400 },
      signal: AbortSignal.timeout(4000),
    }),
  ]);

  let related: RelatedItem[] = [];
  if (relRes.status === 'fulfilled' && relRes.value.ok) {
    const data = await relRes.value.json();
    if (Array.isArray(data)) related = data;
  }

  let videos: VideoItem[] = [];
  if (vidRes.status === 'fulfilled' && vidRes.value.ok) {
    const data = await vidRes.value.json();
    if (Array.isArray(data.items)) {
      videos = data.items
        .filter((v: VideoItem) => v.url && v.url.startsWith('http'))
        .slice(0, 5);
    }
  }

  let similars: SimilarItem[] = [];
  if (simRes.status === 'fulfilled' && simRes.value.ok) {
    const data = await simRes.value.json();
    if (Array.isArray(data.items)) {
      similars = data.items.slice(0, 5);
    }
  }

  return { related, videos, similars };
}

async function MovieContent({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const movieId = Number(id);
  if (isNaN(movieId)) notFound();

  const movie = await prisma.movie.findUnique({
    where: { id: movieId },
    include: {
      reviews: {
        include: { user: { select: { name: true } } },
        orderBy: { createdAt: 'desc' },
      },
    },
  });

  if (!movie) notFound();

  const session = await getSession();
  const userId = session?.userId || null;

  const [userMovie, userFolders, extra] = await Promise.all([
    userId
      ? prisma.userMovie.findUnique({
          where: { userId_movieId: { userId, movieId: movie.id } },
        })
      : Promise.resolve(null),
    userId
      ? prisma.folder.findMany({
          where: { userId },
          include: {
            movies: {
              where: { movieId: movie.id },
              select: { id: true },
            },
          },
          orderBy: { createdAt: 'asc' },
        })
      : Promise.resolve([]),
    fetchKpExtra(movie.kinopoiskId),
  ]);

  const serializedReviews = movie.reviews.map((r) => ({
    ...r,
    createdAt: r.createdAt.toISOString(),
  }));

  const formattedFolders = userFolders.map((f) => ({
    id: f.id,
    name: f.name,
    parentId: f.parentId,
    hasMovie: f.movies.length > 0,
  }));


  return (
    <div className="space-y-8">
      {/* Основная карточка с постером, описанием и ссылкой на Кинопоиск */}
      <div
        className="flex flex-col md:flex-row gap-8
          bg-white dark:bg-slate-900 p-6
          border border-gray-200 dark:border-slate-800 rounded-xl"
      >
        {movie.posterUrl && movie.posterUrl.startsWith('http') ? (
          <Image
            src={movie.posterUrl}
            alt={movie.title}
            width={240}
            height={352}
            priority
            className="w-60 h-88 object-cover rounded-lg mx-auto md:mx-0 shrink-0"
          />
        ) : (
          <div
            className="w-60 h-88 bg-gray-200 dark:bg-slate-800
              rounded-lg flex items-center justify-center
              text-gray-400 shrink-0 mx-auto md:mx-0"
          >
            Нет постера
          </div>
        )}

        <div className="space-y-4 flex-1">
          {/* Бейджи: тип контента, год, рейтинг КП и метка ручного создания */}
          <div className="flex flex-wrap items-center gap-2">
            <span
              className="px-2.5 py-0.5 text-xs font-semibold
                bg-orange-100 dark:bg-orange-950
                text-orange-700 dark:text-orange-400 rounded"
            >
              {movie.type === 'TV_SERIES' ? 'Сериал' : 'Фильм'}
            </span>
            {movie.year && (
              <span className="text-sm text-gray-500 dark:text-slate-400">
                {movie.year} г.
              </span>
            )}
            {movie.ratingKp && (
              <span
                className="px-2.5 py-0.5 text-xs font-bold
                  bg-amber-100 dark:bg-amber-950
                  text-amber-700 dark:text-amber-400 rounded"
              >
                КП: {movie.ratingKp}
              </span>
            )}
            {movie.isManual && (
              <span
                className="px-2.5 py-0.5 text-xs font-medium
                  bg-slate-100 dark:bg-slate-800
                  text-slate-600 dark:text-slate-300 rounded"
              >
                Добавлено вручную
              </span>
            )}
          </div>

          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
            {movie.title}
          </h1>

          {movie.genres && (
            <p className="text-sm text-gray-500 dark:text-slate-400 capitalize">
              Жанры: {movie.genres}
            </p>
          )}

          <p className="text-gray-700 dark:text-slate-300 leading-relaxed">
            {movie.description || 'Описание отсутствует.'}
          </p>

          {movie.webUrl && (
            <div className="pt-2">
              <a
                href={movie.webUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center min-h-[44px] px-5 py-2.5
                  bg-orange-600 text-white font-medium rounded-lg
                  hover:bg-orange-500 transition-colors"
              >
                Смотреть на Кинопоиске ↗
              </a>
            </div>
          )}
        </div>
      </div>

      {/* Встроенный плеер трейлеров (если найдены видео) */}
      {extra.videos.length > 0 && (
        <TrailerPlayer videos={extra.videos} movieTitle={movie.title} />
      )}

      {/* Блок сиквелов и приквелов франшизы */}
      {extra.related.length > 0 && <SequelsAndPrequels items={extra.related} />}

      {/* Блок похожих фильмов и сериалов */}
      {extra.similars.length > 0 && <SimilarMovies items={extra.similars} />}

      {/* Управление статусом, папками и отзывами */}
      <MovieActionsAndReviews
        movieId={movie.id}
        currentUserId={userId}
        isAdmin={session?.role === 'ADMIN'}
        initialStatus={userMovie?.status || null}
        initialFolders={formattedFolders}
        reviews={serializedReviews}
      />
    </div>
  );
}

export default function MovieDetailsPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<div className="text-center py-12 text-gray-400">Загрузка фильма...</div>}>
      <MovieContent params={params} />
    </Suspense>
  );
}
