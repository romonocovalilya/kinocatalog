import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';

const POPULAR_KP_IDS = [
  301, 447301, 258687, 464963, 404900, 326,
  435, 535341, 42664, 1143242, 79848, 685246,
];

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  }
  const userId = session.userId;

  const body = await request.json();
  const movieId = Number(body.movieId);
  const status = String(body.status || '');

  if (!movieId || !['CATALOG', 'PLANNED', 'WATCHED', 'REMOVE'].includes(status)) {
    return NextResponse.json({ error: 'Некорректные данные' }, { status: 400 });
  }

  if (status === 'REMOVE') {
    await prisma.userMovie.deleteMany({
      where: { userId, movieId },
    });

    const movie = await prisma.movie.findUnique({ where: { id: movieId } });
    const remainingRefs = await prisma.userMovie.count({ where: { movieId } });

    if (
      movie &&
      remainingRefs === 0 &&
      !movie.isManual &&
      !POPULAR_KP_IDS.includes(movie.kinopoiskId)
    ) {
      await prisma.movie.deleteMany({ where: { id: movieId } });
    }

    return NextResponse.json({ removed: true });
  }

  const record = await prisma.userMovie.upsert({
    where: { userId_movieId: { userId, movieId } },
    update: { status },
    create: { userId, movieId, status },
  });

  return NextResponse.json(record);
}
