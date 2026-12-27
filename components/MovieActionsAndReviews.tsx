'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FolderPlus, Check, Plus, CornerDownRight } from 'lucide-react';

interface ReviewItem {
  id: number;
  text: string;
  rating: number;
  createdAt: string;
  userId: number;
  user: { name: string };
}

interface FolderOption {
  id: number;
  name: string;
  parentId: number | null;
  hasMovie: boolean;
}

interface Props {
  movieId: number;
  currentUserId: number | null;
  isAdmin: boolean;
  initialStatus: string | null;
  initialFolders: FolderOption[];
  reviews: ReviewItem[];
}

function stripHtml(html: string) {
  return html
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]*>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .trim();
}

export default function MovieActionsAndReviews({
  movieId,
  currentUserId,
  isAdmin,
  initialStatus,
  initialFolders,
  reviews,
}: Props) {
  const router = useRouter();

  const [status, setStatus] = useState<string | null>(initialStatus);
  const [folders, setFolders] = useState<FolderOption[]>(initialFolders);
  const [folderMenuOpen, setFolderMenuOpen] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [selectedParentId, setSelectedParentId] = useState<string>('');
  const [folderLoading, setFolderLoading] = useState(false);

  const [rating, setRating] = useState(10);
  const [text, setText] = useState('');
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editText, setEditText] = useState('');
  const [editRating, setEditRating] = useState(10);
  const [editError, setEditError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const handleLibrary = async (newStatus: string) => {
    if (!currentUserId) {
      router.push('/login');
      return;
    }
    if (actionLoading) return;

    setActionLoading(true);
    try {
      const res = await fetch('/api/library', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ movieId, status: newStatus }),
      });

      if (res.ok) {
        setStatus(newStatus === 'REMOVE' ? null : newStatus);
        router.refresh();
      }
    } finally {
      setActionLoading(false);
    }
  };

  const handleToggleFolder = async (folderId: number) => {
    if (folderLoading) return;
    setFolderLoading(true);
    try {
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'TOGGLE_MOVIE', folderId, movieId }),
      });
      const data = await res.json();
      if (res.ok) {
        setFolders((prev) =>
          prev.map((f) => (f.id === folderId ? { ...f, hasMovie: data.added } : f))
        );
        router.refresh();
      }
    } finally {
      setFolderLoading(false);
    }
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || folderLoading) return;
    setFolderLoading(true);
    try {
      const parentId = selectedParentId ? Number(selectedParentId) : null;
      const res = await fetch('/api/folders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'CREATE',
          name: newFolderName.trim(),
          parentId,
          movieId,
        }),
      });
      const created = await res.json();
      if (res.ok && created.id) {
        setFolders((prev) => [
          ...prev,
          { id: created.id, name: created.name, parentId: created.parentId || null, hasMovie: true },
        ]);
        setNewFolderName('');
        router.refresh();
      }
    } finally {
      setFolderLoading(false);
    }
  };

  const handleCreateReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);

    try {
      const res = await fetch('/api/reviews', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ movieId, rating, text }),
      });
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Ошибка');
      } else {
        setText('');
        setRating(10);
        router.refresh();
      }
    } catch {
      setError('Ошибка сети');
    } finally {
      setLoading(false);
    }
  };

  const handleUpdateReview = async (id: number) => {
    if (actionLoading) return;
    setEditError('');
    setActionLoading(true);

    try {
      const res = await fetch(`/api/reviews/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text: editText, rating: editRating }),
      });
      const data = await res.json();

      if (!res.ok) {
        setEditError(data.error || 'Ошибка сохранения');
      } else {
        setEditingId(null);
        router.refresh();
      }
    } catch {
      setEditError('Ошибка сети');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDeleteReview = async (id: number) => {
    if (actionLoading) return;
    setActionLoading(true);
    try {
      const res = await fetch(`/api/reviews/${id}`, { method: 'DELETE' });
      if (res.ok) router.refresh();
    } finally {
      setActionLoading(false);
    }
  };

  // Выстраиваем дерево папок (корневые + их подпапки) для списка выбора
  const rootFolders = folders.filter((f) => !f.parentId);
  const orderedFolders: { folder: FolderOption; isSub: boolean }[] = [];
  for (const root of rootFolders) {
    orderedFolders.push({ folder: root, isSub: false });
    const subs = folders.filter((f) => f.parentId === root.id);
    for (const sub of subs) {
      orderedFolders.push({ folder: sub, isSub: true });
    }
  }
  return (
    <div className="space-y-8">
      {/* Блок 1: Кнопки добавления в каталог, библиотеку и папки */}
      <div className="flex flex-wrap items-center gap-3 relative">
        <button
          type="button"
          disabled={actionLoading}
          onClick={() => handleLibrary('CATALOG')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border
            transition-colors disabled:opacity-50 cursor-pointer ${
              status === 'CATALOG'
                ? 'bg-orange-600 text-white border-orange-600'
                : 'bg-white dark:bg-slate-900 border-gray-300 dark:border-slate-700 hover:border-orange-500'
            }`}
        >
          {status === 'CATALOG' ? '✓ В общем каталоге' : '+ В общий каталог'}
        </button>

        <button
          type="button"
          disabled={actionLoading}
          onClick={() => handleLibrary('PLANNED')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border
            transition-colors disabled:opacity-50 cursor-pointer ${
              status === 'PLANNED'
                ? 'bg-amber-600 text-white border-amber-600'
                : 'bg-white dark:bg-slate-900 border-gray-300 dark:border-slate-700 hover:border-amber-500'
            }`}
        >
          {status === 'PLANNED' ? '✓ В списке «Не просмотрено»' : '+ Буду смотреть'}
        </button>

        <button
          type="button"
          disabled={actionLoading}
          onClick={() => handleLibrary('WATCHED')}
          className={`min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border
            transition-colors disabled:opacity-50 cursor-pointer ${
              status === 'WATCHED'
                ? 'bg-emerald-600 text-white border-emerald-600'
                : 'bg-white dark:bg-slate-900 border-gray-300 dark:border-slate-700 hover:border-emerald-500'
            }`}
        >
          {status === 'WATCHED' ? '✓ Просмотрено' : 'Отметить просмотренным'}
        </button>

        {/* Кнопка «Добавить в папку» */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              if (!currentUserId) {
                router.push('/login');
                return;
              }
              setFolderMenuOpen((prev) => !prev);
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg text-sm font-medium border
              border-gray-300 dark:border-slate-700 bg-white dark:bg-slate-900
              hover:border-orange-500 transition-colors cursor-pointer
              inline-flex items-center gap-2"
          >
            <FolderPlus className="w-4 h-4 text-orange-500" />
            <span>Добавить в папку</span>
          </button>

          {folderMenuOpen && (
            <div
              className="absolute left-0 mt-2 w-80 bg-white dark:bg-slate-900
                border border-gray-200 dark:border-slate-700 rounded-xl shadow-xl
                p-3 z-30 space-y-3"
            >
              <p className="text-xs font-semibold uppercase text-gray-400">
                Ваши папки и подпапки
              </p>

              {orderedFolders.length === 0 ? (
                <p className="text-xs text-gray-500 dark:text-slate-400">
                  У вас пока нет папок. Создайте первую ниже.
                </p>
              ) : (
                <div className="max-h-48 overflow-y-auto space-y-1">
                  {orderedFolders.map(({ folder, isSub }) => (
                    <button
                      key={folder.id}
                      type="button"
                      disabled={folderLoading}
                      onClick={() => handleToggleFolder(folder.id)}
                      className={`w-full min-h-[40px] py-1.5 pr-2.5 rounded-lg text-sm
                        flex items-center justify-between hover:bg-gray-100
                        dark:hover:bg-slate-800 transition-colors cursor-pointer ${
                          isSub ? 'pl-6 text-gray-600 dark:text-slate-300' : 'pl-2.5 font-medium'
                        }`}
                    >
                      <span className="truncate flex items-center gap-1.5">
                        {isSub && <CornerDownRight className="w-3.5 h-3.5 text-gray-400 shrink-0" />}
                        <span className="truncate">{folder.name}</span>
                      </span>
                      {folder.hasMovie && (
                        <Check className="w-4 h-4 text-orange-500 shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}

              {/* Форма создания корневой папки или подпапки */}
              <form
                onSubmit={handleCreateFolder}
                className="space-y-2 pt-2 border-t border-gray-100 dark:border-slate-800"
              >
                {rootFolders.length > 0 && (
                  <select
                    aria-label="Родительская папка"
                    value={selectedParentId}
                    onChange={(e) => setSelectedParentId(e.target.value)}
                    className="w-full min-h-[38px] px-2.5 py-1 text-xs border
                      border-gray-300 dark:border-slate-700 rounded-lg
                      bg-gray-50 dark:bg-slate-950 text-gray-700 dark:text-slate-300"
                  >
                    <option value="">Создать в корне (основная папка)</option>
                    {rootFolders.map((rf) => (
                      <option key={rf.id} value={rf.id}>
                        Подпапка внутри: {rf.name}
                      </option>
                    ))}
                  </select>
                )}

                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={newFolderName}
                    onChange={(e) => setNewFolderName(e.target.value)}
                    placeholder={selectedParentId ? 'Название подпапки...' : 'Новая папка...'}
                    className="flex-1 min-w-0 min-h-[40px] px-2.5 py-1 text-xs border
                      border-gray-300 dark:border-slate-700 rounded-lg
                      bg-gray-50 dark:bg-slate-950"
                  />
                  <button
                    type="submit"
                    disabled={folderLoading || !newFolderName.trim()}
                    aria-label="Создать папку"
                    className="min-w-[40px] min-h-[40px] flex items-center justify-center
                      bg-orange-600 text-white rounded-lg hover:bg-orange-500
                      disabled:opacity-50 cursor-pointer"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>

        {status && (
          <button
            type="button"
            disabled={actionLoading}
            onClick={() => handleLibrary('REMOVE')}
            className="min-h-[44px] px-4 py-2 rounded-lg text-sm text-red-600 dark:text-red-400
              hover:bg-red-50 dark:hover:bg-red-950/40 disabled:opacity-50 cursor-pointer"
          >
            Убрать полностью
          </button>
        )}
      </div>
      {/* Блок 2: Форма добавления нового отзыва */}
      <div className="space-y-4 pt-6 border-t border-gray-200 dark:border-slate-800">
        <h2 className="text-xl font-bold">Отзывы зрителей ({reviews.length})</h2>

        {currentUserId ? (
          <form
            onSubmit={handleCreateReview}
            className="bg-white dark:bg-slate-900 p-4 border border-gray-200
              dark:border-slate-800 rounded-xl space-y-3"
          >
            {error && <p className="text-sm text-red-500">{error}</p>}

            <div className="flex items-center gap-3">
              <label htmlFor="review-rating" className="text-sm font-medium">
                Ваша оценка (1-10):
              </label>
              <input
                id="review-rating"
                type="number"
                min={1}
                max={10}
                value={rating}
                onChange={(e) => setRating(Number(e.target.value))}
                className="w-20 min-h-[44px] px-3 py-1.5 border border-gray-300
                  dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
              />
            </div>

            <textarea
              rows={3}
              required
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Напишите ваше впечатление о фильме или сериале..."
              className="w-full px-3 py-2 border border-gray-300
                dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
            />

            <button
              type="submit"
              disabled={loading}
              className="min-h-[44px] px-5 py-2 bg-orange-600 text-white rounded-lg
                text-sm font-medium hover:bg-orange-500 disabled:opacity-50 cursor-pointer"
            >
              {loading ? 'Публикация...' : 'Опубликовать отзыв'}
            </button>
          </form>
        ) : (
          <p className="text-sm text-gray-500 dark:text-slate-400">
            Войдите в аккаунт, чтобы добавить в каталог или оставить отзыв.
          </p>
        )}

        {/* Блок 3: Список отзывов и рецензий */}
        <div className="space-y-3">
          {reviews.map((rev) => (
            <div
              key={rev.id}
              className="p-4 bg-white dark:bg-slate-900 border border-gray-200
                dark:border-slate-800 rounded-xl space-y-2"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-semibold">{rev.user.name}</span>
                  <span
                    className="px-2 py-0.5 text-xs font-bold bg-orange-100
                      dark:bg-orange-950 text-orange-700 dark:text-orange-400 rounded"
                  >
                    Оценка: {rev.rating}/10
                  </span>
                </div>

                {(currentUserId === rev.userId || isAdmin) && (
                  <div className="flex gap-2 text-xs">
                    {currentUserId === rev.userId && (
                      <button
                        type="button"
                        disabled={actionLoading}
                        onClick={() => {
                          setEditingId(rev.id);
                          setEditText(rev.text);
                          setEditRating(rev.rating);
                          setEditError('');
                        }}
                        className="min-h-[44px] px-2 inline-flex items-center
                          text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                      >
                        Редактировать
                      </button>
                    )}

                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleDeleteReview(rev.id)}
                      className="min-h-[44px] px-2 inline-flex items-center
                        text-red-600 dark:text-red-400 hover:underline cursor-pointer"
                    >
                      Удалить
                    </button>
                  </div>
                )}
              </div>

              {editingId === rev.id ? (
                <div className="space-y-2 pt-2">
                  {editError && <p className="text-xs text-red-500">{editError}</p>}
                  <input
                    type="number"
                    min={1}
                    max={10}
                    value={editRating}
                    onChange={(e) => setEditRating(Number(e.target.value))}
                    className="w-20 min-h-[44px] px-2 py-1 border border-gray-300
                      dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                  />
                  <textarea
                    rows={2}
                    value={editText}
                    onChange={(e) => setEditText(e.target.value)}
                    className="w-full px-3 py-1.5 border border-gray-300
                      dark:border-slate-700 rounded bg-white dark:bg-slate-950"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => handleUpdateReview(rev.id)}
                      className="min-h-[44px] px-4 py-1 bg-orange-600 text-white
                        text-xs rounded disabled:opacity-50 cursor-pointer"
                    >
                      {actionLoading ? 'Сохранение...' : 'Сохранить'}
                    </button>
                    <button
                      type="button"
                      disabled={actionLoading}
                      onClick={() => setEditingId(null)}
                      className="min-h-[44px] px-4 py-1 border border-gray-300
                        dark:border-slate-700 text-xs rounded cursor-pointer"
                    >
                      Отмена
                    </button>
                  </div>
                </div>
              ) : (
                <p className="text-sm text-gray-700 dark:text-slate-300 whitespace-pre-line">
                  {stripHtml(rev.text)}
                </p>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
