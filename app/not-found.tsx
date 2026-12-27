import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="text-center py-20 space-y-4">
      <h1 className="text-4xl font-bold text-orange-600">404</h1>
      <h2 className="text-xl font-semibold">Страница не найдена</h2>
      <p className="text-gray-500 dark:text-slate-400">
        Запрашиваемый фильм или раздел не существует.
      </p>
      <Link
        href="/"
        className="inline-flex items-center justify-center min-h-[44px] px-6 py-2.5 bg-orange-600 text-white rounded-lg hover:bg-orange-500 transition-colors"
      >
        Вернуться на главную
      </Link>
    </div>
  );
}
