import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { z } from 'zod';

const reviewSchema = z.object({
  movieId: z.coerce.number(),
  rating: z.coerce.number().min(1).max(10),
  text: z.string().min(5, 'Отзыв должен содержать минимум 5 символов').max(1000),
});

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  }

  try {
    const body = await request.json();
    const parsed = reviewSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const review = await prisma.review.create({
      data: {
        userId: session.userId,
        movieId: parsed.data.movieId,
        rating: parsed.data.rating,
        text: parsed.data.text,
      },
    });

    return NextResponse.json(review);
  } catch {
    return NextResponse.json({ error: 'Ошибка создания отзыва' }, { status: 500 });
  }
}
