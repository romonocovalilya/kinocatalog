'use client';

export default function Error({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <div className="text-center py-20 space-y-4">
      <h2 className="text-2xl font-bold text-red-600 dark:text-red-400">
        Произошла ошибка при загрузке данных
      </h2>
      <p className="text-gray-500 dark:text-slate-400">
        Попробуйте обновить страницу или повторить действие.
      </p>
      <button
        type="button"
        onClick={() => reset()}
        className="min-h-[44px] px-6 py-2.5 bg-orange-600 text-white rounded-lg hover:bg-orange-500 transition-colors cursor-pointer"
      >
        Попробовать снова
      </button>
    </div>
  );
}
