import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { createSession } from '@/lib/session';
import { checkRateLimit } from '@/lib/rate-limit';

export async function POST(request: Request) {
  try {
    const ip = request.headers.get('x-forwarded-for') || 'local';
    const rate = checkRateLimit(`login:${ip}`, 5, 60_000);
    if (!rate.allowed) {
      return NextResponse.json(
        { error: `Слишком много попыток входа. Повторите через ${rate.retryAfterSec} сек.` },
        { status: 429 }
      );
    }

    const { email, password } = await request.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Введите email и пароль' }, { status: 400 });
    }

    const user = await prisma.user.findUnique({ where: { email: String(email).trim() } });
    if (!user) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    const isValid = await bcrypt.compare(String(password), user.passwordHash);
    if (!isValid) {
      return NextResponse.json({ error: 'Неверный email или пароль' }, { status: 401 });
    }

    await createSession(user.id, user.role);

    return NextResponse.json({ id: user.id, name: user.name, role: user.role });
  } catch {
    return NextResponse.json({ error: 'Ошибка сервера при входе' }, { status: 500 });
  }
}
