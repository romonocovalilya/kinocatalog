import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';

const KP_HOST = 'https://kinopoiskapiunofficial.tech';

const POPULAR_KP_IDS = [
  301, 447301, 258687, 464963, 404900, 326,
  435, 535341, 42664, 1143242, 79848, 685246,
];

function cleanHtml(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const kinopoiskId = Number(body.kinopoiskId);
    const addToCatalog = Boolean(body.addToCatalog);

    if (!kinopoiskId) {
      return NextResponse.json({ error: 'Некорректный ID фильма' }, { status: 400 });
    }

    const session = await getSession();
    const userId = session?.userId || null;

    if (addToCatalog && !userId) {
      return NextResponse.json({ error: 'Необходима авторизация' }, { status: 401 });
    }

    await prisma.movie.deleteMany({
      where: {
        kinopoiskId: { notIn: [kinopoiskId, ...POPULAR_KP_IDS] },
        isManual: false,
        inLibraries: { none: {} },
      },
    });

    let movie = await prisma.movie.findUnique({ where: { kinopoiskId } });

    if (!movie) {
      const apiKey = process.env.KINOPOISK_API_KEY;
      let res: Response;

      try {
        res = await fetch(`${KP_HOST}/api/v2.2/films/${kinopoiskId}`, {
          headers: {
            'X-API-KEY': apiKey || '',
            'Content-Type': 'application/json',
          },
          signal: AbortSignal.timeout(6000),
        });
      } catch {
        return NextResponse.json(
          { error: 'Сервер Кинопоиска не отвечает (таймаут). Попробуйте ещё раз.' },
          { status: 504 }
        );
      }

      if (!res.ok) {
        return NextResponse.json(
          { error: 'Карточка с этим ID отсутствует в базе API Кинопоиска' },
          { status: 404 }
        );
      }

      const d = await res.json();
      const genresList = Array.isArray(d.genres)
        ? d.genres.map((g: { genre: string }) => g.genre).join(', ')
        : null;

      const rawPoster = d.posterUrlPreview || d.posterUrl || null;
      const cleanPoster =
        rawPoster && rawPoster.startsWith('http') && !rawPoster.includes('no-poster')
          ? rawPoster
          : null;

      const defaultKpUrl = ['https://kinopoisk.ru', 'film', String(kinopoiskId), ''].join('/');

      movie = await prisma.movie.create({
        data: {
          kinopoiskId,
          title: d.nameRu || d.nameOriginal || 'Без названия',
          type: d.type || 'FILM',
          year: d.year || null,
          genres: genresList,
          ratingKp: d.ratingKinopoisk || null,
          posterUrl: cleanPoster,
          description: d.description || d.shortDescription || null,
          webUrl: d.webUrl || defaultKpUrl,
        },
      });
    }

    if (addToCatalog && userId) {
      await prisma.userMovie.upsert({
        where: { userId_movieId: { userId, movieId: movie.id } },
        update: {},
        create: { userId, movieId: movie.id, status: 'CATALOG' },
      });
    }

    const existingReviews = await prisma.review.count({ where: { movieId: movie.id } });
    if (existingReviews === 0) {
      try {
        const apiKey = process.env.KINOPOISK_API_KEY;
        const revRes = await fetch(
          `${KP_HOST}/api/v2.2/films/${kinopoiskId}/reviews?page=1&order=DATE_DESC`,
          {
            headers: {
              'X-API-KEY': apiKey || '',
              'Content-Type': 'application/json',
            },
            signal: AbortSignal.timeout(4000),
          }
        );

        if (revRes.ok) {
          const revData = await revRes.json();
          const kpReviews = (revData.items || []).slice(0, 2);

          if (kpReviews.length > 0) {
            const kpUser = await prisma.user.upsert({
              where: { email: 'kinopoisk@import.local' },
              update: {},
              create: {
                email: 'kinopoisk@import.local',
                name: 'Кинопоиск',
                passwordHash: 'system_import',
                role: 'USER',
              },
            });

            for (const item of kpReviews) {
              const score = item.type === 'POSITIVE' ? 9 : item.type === 'NEGATIVE' ? 3 : 6;
              const authorPrefix = item.author ? `[${item.author}]: ` : '';
              const cleanDescription = cleanHtml(item.description || '');
              const cleanText = (authorPrefix + cleanDescription).slice(0, 950);

              if (cleanDescription) {
                await prisma.review.create({
                  data: {
                    userId: kpUser.id,
                    movieId: movie.id,
                    rating: score,
                    text: cleanText,
                  },
                });
              }
            }
          }
        }
      } catch {
        // Игнорируем таймаут рецензий
      }
    }

    return NextResponse.json(movie);
  } catch {
    return NextResponse.json({ error: 'Ошибка сервера при сохранении фильма' }, { status: 500 });
  }
}
