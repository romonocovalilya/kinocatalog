import { NextResponse } from 'next/server';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';

export async function POST(request: Request) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json({ error: 'Не авторизован' }, { status: 401 });
  }
  const userId = session.userId;

  try {
    const body = await request.json();
    const action = String(body.action || '');

    // 1. Создание корневой папки или подпапки (если передан parentId)
    if (action === 'CREATE') {
      const name = String(body.name || '').trim();
      const movieId = Number(body.movieId) || null;
      const parentId = Number(body.parentId) || null;

      if (!name || name.length > 60) {
        return NextResponse.json(
          { error: 'Введите корректное название папки' },
          { status: 400 }
        );
      }

      if (parentId) {
        const parentFolder = await prisma.folder.findFirst({
          where: { id: parentId, userId },
        });
        if (!parentFolder) {
          return NextResponse.json(
            { error: 'Родительская папка не найдена' },
            { status: 404 }
          );
        }
      }

      const folder = await prisma.folder.create({
        data: { name, userId, parentId },
      });

      if (movieId) {
        await prisma.folderMovie.create({
          data: { folderId: folder.id, movieId },
        });
      }

      return NextResponse.json(folder);
    }

    // 2. Добавление или удаление фильма из папки
    if (action === 'TOGGLE_MOVIE') {
      const folderId = Number(body.folderId);
      const movieId = Number(body.movieId);

      const folder = await prisma.folder.findFirst({
        where: { id: folderId, userId },
      });
      if (!folder || !movieId) {
        return NextResponse.json({ error: 'Папка не найдена' }, { status: 404 });
      }

      const existing = await prisma.folderMovie.findUnique({
        where: { folderId_movieId: { folderId, movieId } },
      });

      if (existing) {
        await prisma.folderMovie.delete({ where: { id: existing.id } });
        return NextResponse.json({ added: false });
      } else {
        await prisma.folderMovie.create({ data: { folderId, movieId } });
        return NextResponse.json({ added: true });
      }
    }

    // 3. Удаление папки (сначала удаляем вложенные подпапки, затем саму папку)
    if (action === 'DELETE_FOLDER') {
      const folderId = Number(body.folderId);
      if (!folderId) {
        return NextResponse.json(
          { error: 'Некорректный ID папки' },
          { status: 400 }
        );
      }

      await prisma.folder.deleteMany({
        where: { parentId: folderId, userId },
      });

      await prisma.folder.deleteMany({
        where: { id: folderId, userId },
      });

      return NextResponse.json({ deleted: true });
    }

    return NextResponse.json({ error: 'Неизвестное действие' }, { status: 400 });
  } catch {
    return NextResponse.json(
      { error: 'Ошибка сервера при работе с папками' },
      { status: 500 }
    );
  }
}
