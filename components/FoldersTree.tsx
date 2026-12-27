'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Folder,
  FolderOpen,
  FolderPlus,
  ChevronDown,
  ChevronRight,
  Trash2,
} from 'lucide-react';

export interface MovieShort {
  id: number;
  title: string;
  type: string;
  year: number | null;
  posterUrl: string | null;
}

export interface FolderWithMovies {
  id: number;
  name: string;
  parentId: number | null;
  movies: { id: number; movie: MovieShort }[];
}

interface FoldersTreeProps {
  folders: FolderWithMovies[];
  setFolders: React.Dispatch<React.SetStateAction<FolderWithMovies[]>>;
  expandedFolderIds: number[];
  toggleFolderExpand: (folderId: number) => void;
  renderMovieGrid: (
    moviesList: MovieShort[],
    folderId?: number,
    emptyText?: string
  ) => React.ReactNode;
}

export default function FoldersTree({
  folders,
  setFolders,
  expandedFolderIds,
  toggleFolderExpand,
  renderMovieGrid,
}: FoldersTreeProps) {
  const router = useRouter();
  const [creatingForParentId, setCreatingForParentId] = useState<number | 'ROOT' | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingLoading, setCreatingLoading] = useState(false);

  const rootFolders = folders.filter((f) => !f.parentId);

  const handleCreateFolderSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || creatingLoading || creatingForParentId === null) return;

    setCreatingLoading(true);
    try {
      const parentId = creatingForParentId === 'ROOT' ? null : creatingForParentId;
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE',
          name: newFolderName.trim(),
          parentId,
        }),
      });
      const created = await res.json();
      if (res.ok && created.id) {
        setFolders((prev) => [
          ...prev,
          { id: created.id, name: created.name, parentId: created.parentId || null, movies: [] },
        ]);
        if (parentId && !expandedFolderIds.includes(parentId)) {
          toggleFolderExpand(parentId);
        }
        setNewFolderName('');
        setCreatingForParentId(null);
        router.refresh();
      }
    } finally {
      setCreatingLoading(false);
    }
  };

  const handleDeleteFolder = async (e: React.MouseEvent, folderId: number) => {
    e.stopPropagation();
    try {
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'DELETE_FOLDER', folderId }),
      });
      if (res.ok) {
        setFolders((prev) => prev.filter((f) => f.id !== folderId && f.parentId !== folderId));
        router.refresh();
      } else {
        const err = await res.json().catch(() => ({}));
        alert(err.error || 'Не удалось удалить папку');
      }
    } catch {
      alert('Ошибка сети при удалении папки');
    }
  };
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-sm text-gray-500 dark:text-slate-400">
          Организуйте фильмы и вселенные по папкам и вложенным подпапкам.
        </p>
        <button
          type="button"
          onClick={() => {
            setCreatingForParentId('ROOT');
            setNewFolderName('');
          }}
          className="min-h-[40px] px-3.5 py-1.5 rounded-lg bg-orange-600 text-white
            text-xs font-semibold hover:bg-orange-500 transition-colors
            inline-flex items-center gap-1.5 cursor-pointer"
        >
          <FolderPlus className="w-4 h-4" />
          <span>Новая папка</span>
        </button>
      </div>

      {creatingForParentId === 'ROOT' && (
        <form
          onSubmit={handleCreateFolderSubmit}
          className="flex flex-wrap gap-2 p-3 rounded-xl bg-white dark:bg-slate-900
            border border-orange-500/50"
        >
          <input
            type="text"
            autoFocus
            value={newFolderName}
            onChange={(e) => setNewFolderName(e.target.value)}
            placeholder="Название основной папки (например: Киновселенная Marvel)..."
            className="flex-1 min-w-[200px] min-h-[40px] px-3 py-1.5 text-sm border
              border-gray-300 dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-950"
          />
          <button
            type="submit"
            disabled={creatingLoading || !newFolderName.trim()}
            className="min-h-[40px] px-4 py-1.5 bg-orange-600 text-white rounded-lg
              text-xs font-medium hover:bg-orange-500 disabled:opacity-50 cursor-pointer"
          >
            Создать
          </button>
          <button
            type="button"
            onClick={() => setCreatingForParentId(null)}
            className="min-h-[40px] px-3 py-1.5 border border-gray-300 dark:border-slate-700
              rounded-lg text-xs cursor-pointer"
          >
            Отмена
          </button>
        </form>
      )}

      {rootFolders.length === 0 ? (
        <div
          className="border-2 border-dashed border-gray-300 dark:border-slate-800
            bg-white/50 dark:bg-slate-900/40 rounded-xl p-12 text-center
            text-gray-500 dark:text-slate-400"
        >
          У вас пока нет папок. Создайте папку выше или нажмите «Добавить в папку» на странице фильма.
        </div>
      ) : (
        <div className="space-y-3">
          {rootFolders.map((folder) => {
            const isExpanded = expandedFolderIds.includes(folder.id);
            const subFolders = folders.filter((f) => f.parentId === folder.id);
            const totalInSub = subFolders.reduce((sum, sf) => sum + sf.movies.length, 0);

            return (
              <div
                key={folder.id}
                className="bg-white dark:bg-slate-900 border border-gray-200
                  dark:border-slate-800 rounded-xl overflow-hidden transition-all"
              >
                <div
                  onClick={() => toggleFolderExpand(folder.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      toggleFolderExpand(folder.id);
                    }
                  }}
                  className="min-h-[56px] px-4 py-3 flex items-center justify-between gap-3
                    hover:bg-gray-50 dark:hover:bg-slate-800/60 transition-colors cursor-pointer select-none"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    {isExpanded ? (
                      <ChevronDown className="w-5 h-5 text-orange-500 shrink-0" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-gray-400 shrink-0" />
                    )}
                    {isExpanded ? (
                      <FolderOpen className="w-5 h-5 text-orange-500 shrink-0" />
                    ) : (
                      <Folder className="w-5 h-5 text-orange-500 shrink-0" />
                    )}
                    <span className="font-semibold text-gray-900 dark:text-white truncate">
                      {folder.name}
                    </span>
                    <span
                      className="px-2 py-0.5 text-xs font-bold rounded-full
                        bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-400 shrink-0"
                    >
                      {folder.movies.length + totalInSub}
                    </span>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setCreatingForParentId(folder.id);
                        setNewFolderName('');
                        if (!isExpanded) toggleFolderExpand(folder.id);
                      }}
                      title="Добавить подпапку"
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs
                        text-orange-600 dark:text-orange-400 hover:bg-orange-50
                        dark:hover:bg-orange-950/40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <FolderPlus className="w-4 h-4" />
                      <span className="hidden sm:inline">+ Подпапка</span>
                    </button>

                    <button
                      type="button"
                      onClick={(e) => handleDeleteFolder(e, folder.id)}
                      title="Удалить папку"
                      className="min-h-[40px] px-2.5 py-1.5 rounded-lg text-xs
                        text-gray-400 hover:text-red-600 dark:hover:text-red-400
                        hover:bg-red-50 dark:hover:bg-red-950/40 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-4 h-4" />
                      <span className="hidden sm:inline">Удалить</span>
                    </button>
                  </div>
                </div>
                {isExpanded && (
                  <div className="p-4 pt-3 border-t border-gray-100 dark:border-slate-800 space-y-5">
                    {creatingForParentId === folder.id && (
                      <form
                        onSubmit={handleCreateFolderSubmit}
                        className="flex flex-wrap gap-2 p-3 rounded-lg bg-gray-50 dark:bg-slate-950
                          border border-orange-500/40"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={newFolderName}
                          onChange={(e) => setNewFolderName(e.target.value)}
                          placeholder="Название подпапки (например: Основная сага или Расширенная)..."
                          className="flex-1 min-w-[200px] min-h-[38px] px-3 py-1 text-xs border
                            border-gray-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900"
                        />
                        <button
                          type="submit"
                          disabled={creatingLoading || !newFolderName.trim()}
                          className="min-h-[38px] px-3.5 py-1 bg-orange-600 text-white rounded-lg
                            text-xs font-medium hover:bg-orange-500 disabled:opacity-50 cursor-pointer"
                        >
                          Создать подпапку
                        </button>
                        <button
                          type="button"
                          onClick={() => setCreatingForParentId(null)}
                          className="min-h-[38px] px-3 py-1 border border-gray-300 dark:border-slate-700
                            rounded-lg text-xs cursor-pointer"
                        >
                          Отмена
                        </button>
                      </form>
                    )}

                    {subFolders.length > 0 && (
                      <div className="space-y-2.5 pl-3 sm:pl-6 border-l-2 border-orange-500/30">
                        {subFolders.map((sub) => {
                          const isSubExpanded = expandedFolderIds.includes(sub.id);
                          return (
                            <div
                              key={sub.id}
                              className="bg-gray-50/70 dark:bg-slate-950/60
                                border border-gray-200 dark:border-slate-800 rounded-xl overflow-hidden"
                            >
                              <div
                                onClick={() => toggleFolderExpand(sub.id)}
                                role="button"
                                tabIndex={0}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    toggleFolderExpand(sub.id);
                                  }
                                }}
                                className="min-h-[48px] px-3.5 py-2 flex items-center justify-between gap-2
                                  hover:bg-gray-100/80 dark:hover:bg-slate-900/80 cursor-pointer select-none"
                              >
                                <div className="flex items-center gap-2.5 min-w-0">
                                  {isSubExpanded ? (
                                    <ChevronDown className="w-4 h-4 text-orange-500 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-gray-400 shrink-0" />
                                  )}
                                  <Folder className="w-4 h-4 text-amber-500 shrink-0" />
                                  <span className="text-sm font-medium text-gray-900 dark:text-slate-100 truncate">
                                    {sub.name}
                                  </span>
                                  <span
                                    className="px-2 py-0.5 text-[11px] font-bold rounded-full
                                      bg-amber-100 dark:bg-amber-950
                                      text-amber-700 dark:text-amber-400 shrink-0"
                                  >
                                    {sub.movies.length}
                                  </span>
                                </div>

                                <button
                                  type="button"
                                  onClick={(e) => handleDeleteFolder(e, sub.id)}
                                  title="Удалить подпапку"
                                  className="min-h-[36px] px-2 py-1 rounded-lg text-xs text-gray-400
                                    hover:text-red-600 dark:hover:text-red-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>

                              {isSubExpanded && (
                                <div className="p-3.5 border-t border-gray-200/70 dark:border-slate-800">
                                  {renderMovieGrid(
                                    sub.movies.map((m) => m.movie),
                                    sub.id,
                                    'В этой подпапке пока нет фильмов.'
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    {(folder.movies.length > 0 || subFolders.length === 0) && (
                      <div className="space-y-2">
                        {subFolders.length > 0 && (
                          <p className="text-xs font-semibold uppercase text-gray-400">
                            Общие фильмы в папке «{folder.name}»
                          </p>
                        )}
                        {renderMovieGrid(
                          folder.movies.map((m) => m.movie),
                          folder.id,
                          'В этой папке пока нет фильмов. Добавьте их со страницы фильма или создайте подпапку.'
                        )}
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
