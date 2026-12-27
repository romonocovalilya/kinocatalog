import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import { z } from 'zod';

const updateReviewSchema = z.object({
  rating: z.coerce.number().min(1).max(10),
  text: z.string().min(5, 'Отзыв должен содержать минимум 5 символов').max(1000),
});

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  }

  const review = await prisma.review.findUnique({ where: { id: Number(id) } });
  if (!review || review.userId !== session.userId) {
    return NextResponse.json({ error: 'Нет прав на редактирование' }, { status: 403 });
  }

  const body = await request.json();
  const parsed = updateReviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
  }

  const updated = await prisma.review.update({
    where: { id: Number(id) },
    data: { text: parsed.data.text, rating: parsed.data.rating },
  });

  return NextResponse.json(updated);
}

export async function DELETE(
  _request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  }

  const review = await prisma.review.findUnique({ where: { id: Number(id) } });
  if (!review || (review.userId !== session.userId && session.role !== 'ADMIN')) {
    return NextResponse.json({ error: 'Нет прав на удаление' }, { status: 403 });
  }

  await prisma.review.delete({ where: { id: Number(id) } });
  return NextResponse.json({ deleted: true });
}
