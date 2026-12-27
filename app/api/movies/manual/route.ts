import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { z } from 'zod';

const manualMovieSchema = z.object({
  title: z.string().min(1, 'Укажите название').max(200),
  type: z.enum(['FILM', 'TV_SERIES']),
  year: z.coerce.number().min(1888).max(2035).nullable().optional(),
  genres: z.string().max(200).optional(),
  ratingKp: z.coerce.number().min(0).max(10).nullable().optional(),
  posterUrl: z.string().optional(),
  description: z.string().max(2000).optional(),
  webUrl: z.string().optional(),
  kinopoiskId: z.coerce.number().int().positive().optional(),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Необходима авторизация' }, { status: 401 });
  }
  const userId = session.userId;

  try {
    const body = await request.json();
    const parsed = manualMovieSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const data = parsed.data;
    const kpId = data.kinopoiskId || Math.floor(900000000 + Math.random() * 99999999);

    const cleanPoster =
      data.posterUrl && data.posterUrl.startsWith('http') ? data.posterUrl.trim() : null;

    const cleanWebUrl =
      data.webUrl && data.webUrl.startsWith('http')
        ? data.webUrl.trim()
        : data.kinopoiskId
        ? ['https://kinopoisk.ru', 'film', String(data.kinopoiskId), ''].join('/')
        : null;

    const movie = await prisma.movie.upsert({
      where: { kinopoiskId: kpId },
      update: {
        title: data.title.trim(),
        type: data.type,
        year: data.year || null,
        genres: data.genres?.trim() || null,
        ratingKp: data.ratingKp || null,
        posterUrl: cleanPoster,
        description: data.description?.trim() || null,
        webUrl: cleanWebUrl,
        isManual: true,
      },
      create: {
        kinopoiskId: kpId,
        title: data.title.trim(),
        type: data.type,
        year: data.year || null,
        genres: data.genres?.trim() || null,
        ratingKp: data.ratingKp || null,
        posterUrl: cleanPoster,
        description: data.description?.trim() || null,
        webUrl: cleanWebUrl,
        isManual: true,
      },
    });

    await prisma.userMovie.upsert({
      where: { userId_movieId: { userId, movieId: movie.id } },
      update: { status: 'CATALOG' },
      create: { userId, movieId: movie.id, status: 'CATALOG' },
    });

    return NextResponse.json(movie);
  } catch {
    return NextResponse.json({ error: 'Ошибка при создании карточки' }, { status: 500 });
  }
}
