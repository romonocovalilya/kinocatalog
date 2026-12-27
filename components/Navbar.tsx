import Link from 'next/link';
import { prisma } from '@/lib/prisma';
import { getSession } from '@/lib/session';
import ThemeToggle from './ThemeToggle';
import LogoutButton from './LogoutButton';

export default async function Navbar() {
  // Проверяем текущую JWT-сессию пользователя из httpOnly cookie
  const session = await getSession();
  const currentUser = session
    ? await prisma.user.findUnique({ where: { id: session.userId } })
    : null;

  return (
    <nav
      className="flex flex-wrap items-center gap-2 sm:gap-4
        text-sm font-medium text-gray-700 dark:text-slate-300"
    >
      {/* Ссылка на личный каталог (или популярные фильмы для гостя) */}
      <Link
        href="/"
        className="inline-flex items-center min-h-[44px] px-2
          hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
      >
        Каталог
      </Link>

      {/* Вкладка поиска медиа через API Кинопоиска и ручного создания карточек */}
      <Link
        href="/search"
        className="inline-flex items-center min-h-[44px] px-3 py-1.5 rounded-lg
          bg-orange-50 dark:bg-orange-950/50 text-orange-600 dark:text-orange-400
          border border-orange-200 dark:border-orange-900/60
          hover:bg-orange-100 dark:hover:bg-orange-900/40 transition-colors"
      >
        Найти медиа
      </Link>

      {/* Личная библиотека доступна только авторизованным пользователям */}
      {currentUser && (
        <Link
          href="/library"
          className="inline-flex items-center min-h-[44px] px-2
            hover:text-orange-600 dark:hover:text-orange-400 transition-colors"
        >
          Библиотека
        </Link>
      )}

      {/* Панель аналитики доступна только администраторам */}
      {currentUser?.role === 'ADMIN' && (
        <Link
          href="/admin"
          className="inline-flex items-center min-h-[44px] px-2
            text-orange-600 dark:text-orange-400 font-semibold"
        >
          Админка
        </Link>
      )}

      {/* Переключатель светлой и тёмной темы */}
      <ThemeToggle />

      {/* Блок профиля или кнопка входа */}
      {currentUser ? (
        <div className="flex items-center gap-3">
          <span className="text-sm font-semibold text-gray-900 dark:text-white">
            {currentUser.name}
          </span>
          <LogoutButton />
        </div>
      ) : (
        <Link
          href="/login"
          className="inline-flex items-center justify-center min-h-[44px] px-4 py-2
            bg-orange-600 text-white rounded-lg hover:bg-orange-500 transition-colors"
        >
          Войти
        </Link>
      )}
    </nav>
  );
}
