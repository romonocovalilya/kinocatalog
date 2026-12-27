import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';

const KP_HOST = 'https://kinopoiskapiunofficial.tech';

function isValidPoster(url?: string | null) {
  return Boolean(url && url.startsWith('http') && !url.includes('no-poster'));
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const query = (searchParams.get('q') || '').trim();
  const year = (searchParams.get('year') || '').trim();
  const type = (searchParams.get('type') || '').trim();

  const apiKey = process.env.KINOPOISK_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'API ключ не настроен' }, { status: 500 });
  }

  // Нативный регистронезависимый поиск по PostgreSQL
  const localMovies = query
    ? await prisma.movie.findMany({
        where: {
          ...(year ? { year: Number(year) } : {}),
          ...(type && type !== 'ALL' ? { type } : {}),
          OR: [
            { title: { contains: query, mode: 'insensitive' } },
            ...(/^\d+$/.test(query) ? [{ kinopoiskId: Number(query) }] : []),
          ],
        },
        orderBy: { id: 'desc' },
        take: 20,
      })
    : [];

  const headers = {
    'X-API-KEY': apiKey,
    'Content-Type': 'application/json',
  };

  try {
    if (/^\d+$/.test(query)) {
      const idPath = [KP_HOST, 'api', 'v2.2', 'films', query].join('/');
      const idRes = await fetch(idPath, {
        headers,
        next: { revalidate: 3600 },
        signal: AbortSignal.timeout(8000),
      });
      if (!idRes.ok) {
        return NextResponse.json(localMovies);
      }
      const film = await idRes.json();
      const exists = localMovies.some((m) => m.kinopoiskId === film.kinopoiskId);
      return NextResponse.json(exists ? localMovies : [...localMovies, film]);
    }

    const searchPath = [KP_HOST, 'api', 'v2.2', 'films'].join('/');
    const url = new URL(searchPath);
    if (query) url.searchParams.set('keyword', query);
    if (year) {
      url.searchParams.set('yearFrom', year);
      url.searchParams.set('yearTo', year);
    }
    if (type && type !== 'ALL') {
      url.searchParams.set('type', type);
    }

    const res = await fetch(url.toString(), {
      headers,
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });

    if (!res.ok) {
      if (localMovies.length > 0) return NextResponse.json(localMovies);
      if (res.status === 402) {
        return NextResponse.json(
          {
            error:
              'Исчерпан дневной лимит запросов API-ключа Кинопоиска (500/день). Используйте создание карточки вручную.',
          },
          { status: 402 }
        );
      }
      return NextResponse.json(
        { error: `Ошибка API Кинопоиска (код ${res.status})` },
        { status: 502 }
      );
    }

    const data = await res.json();
    const apiItems = (data.items || []).filter(
      (item: { posterUrlPreview?: string; posterUrl?: string }) =>
        isValidPoster(item.posterUrlPreview) || isValidPoster(item.posterUrl)
    );

    const localIds = new Set(localMovies.map((m) => m.kinopoiskId));
    const merged = [
      ...localMovies,
      ...apiItems.filter((item: { kinopoiskId: number }) => !localIds.has(item.kinopoiskId)),
    ];

    return NextResponse.json(merged);
  } catch {
    if (localMovies.length > 0) {
      return NextResponse.json(localMovies);
    }
    return NextResponse.json(
      {
        error:
          'Внешний сервер Кинопоиска сейчас перегружен. Повторите попытку позже или создайте карточку вручную.',
      },
      { status: 504 }
    );
  }
}
