export default function Loading() {
  return (
    <div className="flex flex-col items-center justify-center py-20 space-y-4">
      <div className="w-10 h-10 border-4 border-orange-600 border-t-transparent rounded-full animate-spin" />
      <p className="text-sm text-gray-500 dark:text-slate-400">Загрузка страницы...</p>
    </div>
  );
}
