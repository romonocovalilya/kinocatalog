import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { createSession } from '@/lib/session';

const registerSchema = z.object({
  name: z.string().min(2, 'Имя должно быть не короче 2 символов').max(50),
  email: z.string().email('Некорректный email'),
  password: z.string().min(6, 'Пароль должен содержать минимум 6 символов').max(100),
});

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: parsed.error.issues[0].message }, { status: 400 });
    }

    const { name, email, password } = parsed.data;
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return NextResponse.json({ error: 'Пользователь с таким email уже существует' }, { status: 409 });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: { name: name.trim(), email: email.trim(), passwordHash, role: 'USER' },
    });

    await createSession(user.id, user.role);

    return NextResponse.json({ id: user.id, name: user.name, role: user.role });
  } catch {
    return NextResponse.json({ error: 'Ошибка регистрации' }, { status: 500 });
  }
}
