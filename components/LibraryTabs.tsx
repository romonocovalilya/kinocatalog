'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Folder, Download } from 'lucide-react';
import FoldersTree, {
  type MovieShort,
  type FolderWithMovies,
} from './FoldersTree';

interface LibraryItem {
  id: number;
  status: string;
  movie: MovieShort;
}

const STATUS_LABELS: Record<string, string> = {
  CATALOG: 'В каталоге',
  PLANNED: 'Буду смотреть',
  WATCHED: 'Просмотрено',
};

export default function LibraryTabs({
  items,
  initialFolders,
}: {
  items: LibraryItem[];
  initialFolders: FolderWithMovies[];
}) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'PLANNED' | 'WATCHED' | 'FOLDERS'>('PLANNED');
  const [folders, setFolders] = useState<FolderWithMovies[]>(initialFolders);
  const [expandedFolderIds, setExpandedFolderIds] = useState<number[]>([]);

  // Восстанавливаем вкладку, развёрнутые папки и скролл при возврате назад со страницы фильма
  useEffect(() => {
    const savedState = sessionStorage.getItem('library_view_state');
    if (!savedState) return;

    try {
      const parsed = JSON.parse(savedState);
      queueMicrotask(() => {
        if (parsed.activeTab) setActiveTab(parsed.activeTab);
        if (Array.isArray(parsed.expandedFolderIds)) {
          setExpandedFolderIds(parsed.expandedFolderIds);
        }
        if (typeof parsed.scrollY === 'number') {
          requestAnimationFrame(() => {
            window.scrollTo({ top: parsed.scrollY, behavior: 'instant' });
            sessionStorage.removeItem('library_view_state');
          });
        }
      });
    } catch {
      sessionStorage.removeItem('library_view_state');
    }
  }, []);

  const catalogCount = items.filter((item) => item.status === 'CATALOG').length;
  const planned = items.filter((item) => item.status === 'PLANNED');
  const watched = items.filter((item) => item.status === 'WATCHED');
  const rootFolders = folders.filter((f) => !f.parentId);

  const saveViewStateBeforeNavigate = () => {
    sessionStorage.setItem(
      'library_view_state',
      JSON.stringify({
        activeTab,
        expandedFolderIds,
        scrollY: window.scrollY,
      })
    );
  };

  const toggleFolderExpand = (folderId: number) => {
    setExpandedFolderIds((prev) =>
      prev.includes(folderId)
        ? prev.filter((id) => id !== folderId)
        : [...prev, folderId]
    );
  };

  const handleExportCsv = () => {
    const header = ['Название', 'Тип', 'Год', 'Статус'];
    const rows = items.map((item) => [
      `"${item.movie.title.replace(/"/g, '""')}"`,
      item.movie.type === 'TV_SERIES' ? 'Сериал' : 'Фильм',
      item.movie.year || '',
      STATUS_LABELS[item.status] || item.status,
    ]);

    const csvContent =
      '\uFEFF' + [header.join(';'), ...rows.map((r) => r.join(';'))].join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'kinocatalog-library.csv');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleRemoveMovieFromFolder = async (
    e: React.MouseEvent,
    folderId: number,
    movieId: number
  ) => {
    e.preventDefault();
    e.stopPropagation();

    const res = await fetch('/api/folders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'TOGGLE_MOVIE', folderId, movieId }),
    });

    if (res.ok) {
      setFolders((prev) =>
        prev.map((f) =>
          f.id === folderId
            ? { ...f, movies: f.movies.filter((m) => m.movie.id !== movieId) }
            : f
        )
      );
      router.refresh();
    }
  };
  const renderMovieGrid = (
    moviesList: MovieShort[],
    folderId?: number,
    emptyText?: string
  ) => {
    if (moviesList.length === 0) {
      return (
        <div
          className="border-2 border-dashed border-gray-300 dark:border-slate-800
            bg-white/50 dark:bg-slate-900/40 rounded-xl p-6 text-center
            text-sm text-gray-500 dark:text-slate-400"
        >
          {emptyText || 'В этом списке пока пусто.'}
        </div>
      );
    }

    return (
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
        {moviesList.map((movie) => (
          <Link
            key={movie.id}
            href={'/movies/' + movie.id}
            onClick={saveViewStateBeforeNavigate}
            className="bg-white dark:bg-slate-900 border border-gray-200
              dark:border-slate-800 rounded-xl overflow-hidden shadow-sm
              hover:border-orange-500 transition-all flex flex-col relative group"
          >
            {folderId && (
              <button
                type="button"
                onClick={(e) => handleRemoveMovieFromFolder(e, folderId, movie.id)}
                title="Убрать из этой папки"
                aria-label="Убрать из этой папки"
                className="absolute top-1.5 right-1.5 w-9 h-9 rounded-full
                  bg-black/70 text-white text-base flex items-center justify-center
                  opacity-90 sm:opacity-0 sm:group-hover:opacity-100
                  hover:bg-red-600 transition-opacity cursor-pointer z-10"
              >
                ×
              </button>
            )}

            {movie.posterUrl && movie.posterUrl.startsWith('http') ? (
              <div className="relative w-full h-72 bg-gray-200 dark:bg-slate-800">
                <Image
                  src={movie.posterUrl}
                  alt={movie.title}
                  fill
                  sizes="(max-width: 640px) 100vw, (max-width: 768px) 50vw, 25vw"
                  className="object-cover"
                />
              </div>
            ) : (
              <div
                className="w-full h-72 bg-gray-200 dark:bg-slate-800
                  flex items-center justify-center text-gray-400"
              >
                Нет постера
              </div>
            )}

            <div className="p-4">
              <span className="text-xs font-semibold text-orange-600 dark:text-orange-500 uppercase">
                {movie.type === 'TV_SERIES' ? 'Сериал' : 'Фильм'}
              </span>
              <h2 className="font-bold text-base text-gray-900 dark:text-slate-100 line-clamp-2 mt-0.5">
                {movie.title}
              </h2>
              <p className="text-sm text-gray-500 dark:text-slate-400">
                {movie.year || 'Год не указан'}
              </p>
            </div>
          </Link>
        ))}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 items-center">
        <div className="p-3.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl">
          <p className="text-xs text-gray-500 dark:text-slate-400">В общем каталоге</p>
          <p className="text-xl font-bold text-gray-900 dark:text-white mt-0.5">{catalogCount}</p>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl">
          <p className="text-xs text-gray-500 dark:text-slate-400">Буду смотреть</p>
          <p className="text-xl font-bold text-amber-600 dark:text-amber-400 mt-0.5">
            {planned.length}
          </p>
        </div>

        <div className="p-3.5 bg-white dark:bg-slate-900 border border-gray-200 dark:border-slate-800 rounded-xl">
          <p className="text-xs text-gray-500 dark:text-slate-400">Просмотрено</p>
          <p className="text-xl font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">
            {watched.length}
          </p>
        </div>

        <button
          type="button"
          disabled={items.length === 0}
          onClick={handleExportCsv}
          className="h-full min-h-[68px] px-4 py-3 bg-white dark:bg-slate-900
            border border-gray-200 dark:border-slate-800 rounded-xl
            hover:border-orange-500 transition-colors flex flex-col items-center
            justify-center gap-1 text-xs font-semibold text-gray-700
            dark:text-slate-200 disabled:opacity-40 cursor-pointer"
        >
          <Download className="w-4 h-4 text-orange-500" />
          <span>Экспорт в Excel (CSV)</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-4 border-b border-gray-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveTab('PLANNED')}
          className={`min-h-[44px] px-2 pb-2.5 font-semibold transition-colors cursor-pointer ${
            activeTab === 'PLANNED'
              ? 'text-orange-600 dark:text-orange-500 border-b-2 border-orange-600 dark:border-orange-500'
              : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
          }`}
        >
          Не просмотрено ({planned.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('WATCHED')}
          className={`min-h-[44px] px-2 pb-2.5 font-semibold transition-colors cursor-pointer ${
            activeTab === 'WATCHED'
              ? 'text-orange-600 dark:text-orange-500 border-b-2 border-orange-600 dark:border-orange-500'
              : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
          }`}
        >
          Просмотрено ({watched.length})
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('FOLDERS')}
          className={`min-h-[44px] px-2 pb-2.5 font-semibold transition-colors cursor-pointer
            inline-flex items-center gap-1.5 ${
              activeTab === 'FOLDERS'
                ? 'text-orange-600 dark:text-orange-500 border-b-2 border-orange-600 dark:border-orange-500'
                : 'text-gray-500 dark:text-slate-400 hover:text-gray-800 dark:hover:text-slate-200'
            }`}
        >
          <Folder className="w-4 h-4" />
          <span>Мои папки ({rootFolders.length})</span>
        </button>
      </div>

      {activeTab === 'PLANNED' && renderMovieGrid(planned.map((i) => i.movie))}
      {activeTab === 'WATCHED' && renderMovieGrid(watched.map((i) => i.movie))}

      {activeTab === 'FOLDERS' && (
        <FoldersTree
          folders={folders}
          setFolders={setFolders}
          expandedFolderIds={expandedFolderIds}
          toggleFolderExpand={toggleFolderExpand}
          renderMovieGrid={renderMovieGrid}
        />
      )}
    </div>
  );
}
