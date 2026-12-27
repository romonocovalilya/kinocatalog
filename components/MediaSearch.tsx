'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { Plus, X } from 'lucide-react';

interface MovieItem {
  id?: number;
  kinopoiskId: number;
  title?: string;
  nameRu?: string;
  nameOriginal?: string;
  type: string;
  year?: number | null;
  genres?: string | { genre: string }[] | null;
  ratingKp?: number | null;
  ratingKinopoisk?: number | null;
  posterUrl?: string | null;
  posterUrlPreview?: string | null;
}

export default function MediaSearch({
  initialMovies,
  savedKinopoiskIds,
  isLoggedIn,
}: {
  initialMovies: MovieItem[];
  savedKinopoiskIds: number[];
  isLoggedIn: boolean;
}) {
  const router = useRouter();

  const [query, setQuery] = useState('');
  const [year, setYear] = useState('');
  const [type, setType] = useState('ALL');
  const [films, setFilms] = useState<MovieItem[]>(initialMovies);
  const [addedIds, setAddedIds] = useState<number[]>(savedKinopoiskIds);
  const [isSearched, setIsSearched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [addingId, setAddingId] = useState<number | null>(null);
  const [openingId, setOpeningId] = useState<number | null>(null);
  const [error, setError] = useState('');

  // Состояния модального окна ручного добавления карточки
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualType, setManualType] = useState<'FILM' | 'TV_SERIES'>('FILM');
  const [manualYear, setManualYear] = useState('');
  const [manualGenres, setManualGenres] = useState('');
  const [manualRating, setManualRating] = useState('');
  const [manualPoster, setManualPoster] = useState('');
  const [manualWebUrl, setManualWebUrl] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [manualLoading, setManualLoading] = useState(false);
  const [manualError, setManualError] = useState('');

  // Восстанавливаем результаты поиска и точную позицию прокрутки при возврате назад
  useEffect(() => {
    const savedState = sessionStorage.getItem('media_search_state');
    const savedScroll = sessionStorage.getItem('media_search_scroll');

    if (savedState) {
      try {
        const parsed = JSON.parse(savedState);
        if (parsed.isSearched && Array.isArray(parsed.films)) {
          queueMicrotask(() => {
            setQuery(parsed.query || '');
            setYear(parsed.year || '');
            setType(parsed.type || 'ALL');
            setFilms(parsed.films);
            setIsSearched(true);

            if (savedScroll) {
              requestAnimationFrame(() => {
                window.scrollTo({ top: Number(savedScroll), behavior: 'instant' });
                sessionStorage.removeItem('media_search_scroll');
              });
            }
          });
          return;
        }
      } catch {
        sessionStorage.removeItem('media_search_state');
      }
    }

    if (savedScroll) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: Number(savedScroll), behavior: 'instant' });
        sessionStorage.removeItem('media_search_scroll');
      });
    }
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    sessionStorage.removeItem('media_search_scroll');

    if (!query.trim() && !year.trim()) {
      setFilms(initialMovies);
      setIsSearched(false);
      setError('');
      sessionStorage.removeItem('media_search_state');
      return;
    }

    setLoading(true);
    setError('');
    setIsSearched(true);

    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set('q', query.trim());
      if (year.trim()) params.set('year', year.trim());
      if (type !== 'ALL') params.set('type', type);

      const res = await fetch('/api/movies/search?' + params.toString());
      const data = await res.json();

      if (!res.ok) {
        setError(data.error || 'Ошибка поиска');
        setFilms([]);
      } else {
        setFilms(data);
        sessionStorage.setItem(
          'media_search_state',
          JSON.stringify({
            query: query.trim(),
            year: year.trim(),
            type,
            films: data,
            isSearched: true,
          })
        );
      }
    } catch {
      setError('Ошибка сети при выполнении поиска');
    } finally {
      setLoading(false);
    }
  };
  const handleAddToCatalog = async (e: React.MouseEvent, movie: MovieItem) => {
    e.stopPropagation();

    if (!isLoggedIn) {
      router.push('/login');
      return;
    }

    if (addingId !== null || addedIds.includes(movie.kinopoiskId)) return;

    setAddingId(movie.kinopoiskId);
    setError('');

    try {
      const res = await fetch('/api/movies/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kinopoiskId: movie.kinopoiskId, addToCatalog: true }),
      });
      const data = await res.json();

      if (res.ok) {
        setAddedIds((prev) => [...prev, movie.kinopoiskId]);
        router.refresh();
      } else {
        setError(data.error || 'Не удалось добавить в каталог');
      }
    } catch {
      setError('Ошибка сети при добавлении в каталог');
    } finally {
      setAddingId(null);
    }
  };

  const handleOpenDetails = async (movie: MovieItem) => {
    if (openingId !== null) return;
    setOpeningId(movie.kinopoiskId);

    try {
      const res = await fetch('/api/movies/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kinopoiskId: movie.kinopoiskId, addToCatalog: false }),
      });
      const saved = await res.json();

      if (res.ok && saved.id) {
        sessionStorage.setItem('media_search_scroll', String(window.scrollY));
        router.push('/movies/' + saved.id);
      } else {
        setError(saved.error || 'Не удалось открыть карточку');
      }
    } catch {
      setError('Ошибка сети при загрузке фильма');
    } finally {
      setOpeningId(null);
    }
  };

  const handleManualSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (manualLoading) return;
    setManualError('');
    setManualLoading(true);

    try {
      const res = await fetch('/api/movies/manual', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: manualTitle,
          type: manualType,
          year: manualYear ? Number(manualYear) : null,
          genres: manualGenres || undefined,
          ratingKp: manualRating ? Number(manualRating) : null,
          posterUrl: manualPoster || undefined,
          webUrl: manualWebUrl || undefined,
          description: manualDescription || undefined,
        }),
      });
      const data = await res.json();

      if (!res.ok) {
        setManualError(data.error || 'Ошибка создания карточки');
      } else {
        setIsManualOpen(false);
        router.push('/movies/' + data.id);
        router.refresh();
      }
    } catch {
      setManualError('Ошибка сети при сохранении карточки');
    } finally {
      setManualLoading(false);
    }
  };

  const getGenresText = (g: MovieItem['genres']) => {
    if (!g) return '';
    if (typeof g === 'string') return g;
    if (Array.isArray(g)) return g.map((x) => x.genre).join(', ');
    return '';
  };

  const visibleFilms = films.filter((film) => type === 'ALL' || film.type === type);
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          {isSearched ? 'Результаты поиска медиа' : 'Найти медиа через Кинопоиск'}
        </h1>

        <div className="flex flex-wrap items-center gap-2">
          {isSearched && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setYear('');
                setType('ALL');
                setFilms(initialMovies);
                setIsSearched(false);
                setError('');
                sessionStorage.removeItem('media_search_state');
                sessionStorage.removeItem('media_search_scroll');
              }}
              className="min-h-[44px] px-3 text-sm text-orange-600 dark:text-orange-400
                hover:underline cursor-pointer"
            >
              Сбросить поиск
            </button>
          )}

          <button
            type="button"
            onClick={() => {
              if (!isLoggedIn) {
                router.push('/login');
                return;
              }
              setManualTitle(query.trim());
              setManualError('');
              setIsManualOpen(true);
            }}
            className="min-h-[44px] px-4 py-2 rounded-lg border border-gray-300
              dark:border-slate-700 bg-white dark:bg-slate-900
              text-gray-800 dark:text-slate-200 text-sm font-medium
              hover:border-orange-500 transition-colors cursor-pointer
              inline-flex items-center gap-1.5"
          >
            <Plus className="w-4 h-4 text-orange-500" />
            <span>Создать карточку вручную</span>
          </button>
        </div>
      </div>

      {/* Модальное окно ручного добавления карточки */}
      {isManualOpen && (
        <div
          className="fixed inset-0 bg-black/60 backdrop-blur-xs z-50
            flex items-center justify-center p-4"
        >
          <div
            className="bg-white dark:bg-slate-900 border border-gray-200
              dark:border-slate-800 rounded-2xl w-full max-w-lg max-h-[90vh]
              overflow-y-auto p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">
                Новая карточка в каталог
              </h2>
              <button
                type="button"
                onClick={() => setIsManualOpen(false)}
                aria-label="Закрыть окно"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center
                  rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {manualError && (
              <p className="text-sm text-red-500 bg-red-50 dark:bg-red-950/40 p-3 rounded-lg">
                {manualError}
              </p>
            )}

            <form onSubmit={handleManualSubmit} className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                  Название *
                </label>
                <input
                  type="text"
                  required
                  value={manualTitle}
                  onChange={(e) => setManualTitle(e.target.value)}
                  placeholder="Например: Тело"
                  className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                    dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                    Тип *
                  </label>
                  <select
                    value={manualType}
                    onChange={(e) => setManualType(e.target.value as 'FILM' | 'TV_SERIES')}
                    className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                      dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  >
                    <option value="FILM">Фильм</option>
                    <option value="TV_SERIES">Сериал</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                    Год
                  </label>
                  <input
                    type="number"
                    min={1888}
                    max={2035}
                    value={manualYear}
                    onChange={(e) => setManualYear(e.target.value)}
                    placeholder="2026"
                    className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                      dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                    Рейтинг КП
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min={0}
                    max={10}
                    value={manualRating}
                    onChange={(e) => setManualRating(e.target.value)}
                    placeholder="7.4"
                    className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                      dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                  Жанры (через запятую)
                </label>
                <input
                  type="text"
                  value={manualGenres}
                  onChange={(e) => setManualGenres(e.target.value)}
                  placeholder="триллер, драма, детектив"
                  className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                    dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                  Ссылка на картинку постера (необязательно)
                </label>
                <input
                  type="url"
                  value={manualPoster}
                  onChange={(e) => setManualPoster(e.target.value)}
                  placeholder="https://yandex.net..."
                  className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                    dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                  Ссылка на страницу Кинопоиска (необязательно)
                </label>
                <input
                  type="url"
                  value={manualWebUrl}
                  onChange={(e) => setManualWebUrl(e.target.value)}
                  placeholder="https://kinopoisk.ru..."
                  className="w-full min-h-[44px] px-3 py-2 border border-gray-300
                    dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-gray-500 dark:text-slate-400 mb-1">
                  Описание
                </label>
                <textarea
                  rows={3}
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  placeholder="Краткий сюжет..."
                  className="w-full px-3 py-2 border border-gray-300
                    dark:border-slate-700 rounded-lg bg-white dark:bg-slate-950"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsManualOpen(false)}
                  className="min-h-[44px] px-4 py-2 border border-gray-300
                    dark:border-slate-700 rounded-lg text-sm cursor-pointer"
                >
                  Отмена
                </button>
                <button
                  type="submit"
                  disabled={manualLoading}
                  className="min-h-[44px] px-5 py-2 bg-orange-600 text-white
                    rounded-lg text-sm font-medium hover:bg-orange-500
                    disabled:opacity-50 cursor-pointer"
                >
                  {manualLoading ? 'Сохраняем...' : 'Создать и добавить в каталог'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {/* Форма поиска */}
      <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-2">
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Введите название фильма или сериала..."
          className="flex-1 min-h-[44px] px-4 py-2.5 border border-gray-300
            dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900
            text-gray-900 dark:text-white focus:outline-none focus:border-orange-500"
        />

        <input
          type="number"
          min={1900}
          max={2030}
          value={year}
          onChange={(e) => setYear(e.target.value)}
          placeholder="Год"
          className="w-full md:w-28 min-h-[44px] px-3 py-2.5 border border-gray-300
            dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900
            text-gray-900 dark:text-white focus:outline-none focus:border-orange-500"
        />

        <select
          aria-label="Тип контента"
          value={type}
          onChange={(e) => setType(e.target.value)}
          className="w-full md:w-40 min-h-[44px] px-3 py-2.5 border border-gray-300
            dark:border-slate-700 rounded-lg bg-white dark:bg-slate-900
            text-gray-900 dark:text-white focus:outline-none focus:border-orange-500
            cursor-pointer"
        >
          <option value="ALL">Все типы</option>
          <option value="FILM">Фильмы</option>
          <option value="TV_SERIES">Сериалы</option>
        </select>

        <button
          type="submit"
          disabled={loading}
          className="min-h-[44px] px-6 py-2.5 bg-orange-600 text-white rounded-lg
            font-medium hover:bg-orange-500 disabled:opacity-50
            cursor-pointer transition-colors"
        >
          {loading ? 'Ищем...' : 'Найти'}
        </button>
      </form>

      {error && (
        <div
          className="p-4 bg-red-50 dark:bg-red-950/50 text-red-600 dark:text-red-400
            border border-red-200 dark:border-red-900 rounded-lg"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-gray-400">Ищем фильмы и сериалы...</div>
      ) : visibleFilms.length === 0 ? (
        <div
          className="border-2 border-dashed border-gray-300 dark:border-slate-800
            bg-white/50 dark:bg-slate-900/40 rounded-xl p-12 text-center space-y-4"
        >
          <p className="text-gray-500 dark:text-slate-400">
            Ничего не найдено в API. Вы можете добавить этот фильм или сериал вручную.
          </p>
          <button
            type="button"
            onClick={() => {
              if (!isLoggedIn) {
                router.push('/login');
                return;
              }
              setManualTitle(query.trim());
              setIsManualOpen(true);
            }}
            className="inline-flex items-center justify-center min-h-[44px] px-5 py-2
              bg-orange-600 text-white rounded-lg text-sm font-medium hover:bg-orange-500 cursor-pointer"
          >
            + Создать карточку вручную
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {visibleFilms.map((film, index) => {
            const title = film.title || film.nameRu || film.nameOriginal || 'Без названия';
            const poster = film.posterUrl || film.posterUrlPreview;
            const rating = film.ratingKp || film.ratingKinopoisk;
            const genresText = getGenresText(film.genres);
            const isAdded = addedIds.includes(film.kinopoiskId);
            const isAdding = addingId === film.kinopoiskId;

            return (
              <div
                key={film.kinopoiskId}
                onClick={() => handleOpenDetails(film)}
                className="cursor-pointer bg-white dark:bg-slate-900 border border-gray-200
                  dark:border-slate-800 rounded-xl overflow-hidden shadow-sm
                  hover:shadow-md hover:border-orange-500 transition-all
                  flex flex-col relative"
              >
                {openingId === film.kinopoiskId && (
                  <div
                    className="absolute inset-0 bg-black/60 flex items-center
                      justify-center text-white font-medium text-sm z-20"
                  >
                    Открываем...
                  </div>
                )}

                {poster && poster.startsWith('http') ? (
                  <div className="relative w-full h-72 bg-gray-200 dark:bg-slate-800">
                    <Image
                      src={poster}
                      alt={title}
                      fill
                      priority={index < 4}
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

                <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="text-xs font-semibold text-orange-600
                          dark:text-orange-500 uppercase"
                      >
                        {film.type === 'TV_SERIES' ? 'Сериал' : 'Фильм'}
                      </span>
                      <span className="text-xs text-gray-400">{film.year || ''}</span>
                    </div>

                    <h2
                      className="font-bold text-base text-gray-900
                        dark:text-slate-100 line-clamp-2 mt-1"
                    >
                      {title}
                    </h2>

                    {genresText && (
                      <p
                        className="text-xs text-gray-500 dark:text-slate-400
                          line-clamp-1 mt-1"
                      >
                        {genresText}
                      </p>
                    )}

                    {rating && (
                      <p className="text-xs font-medium text-gray-700 dark:text-slate-300 mt-1.5">
                        Рейтинг КП:{' '}
                        <span className="text-orange-600 dark:text-orange-400 font-bold">
                          {rating}
                        </span>
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={isAdded || isAdding}
                    onClick={(e) => handleAddToCatalog(e, film)}
                    className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-sm
                      font-medium transition-colors cursor-pointer ${
                        isAdded
                          ? 'bg-emerald-600/15 text-emerald-600 dark:text-emerald-400 border border-emerald-600/30 cursor-default'
                          : 'bg-orange-600 text-white hover:bg-orange-500 disabled:opacity-50'
                      }`}
                  >
                    {isAdding
                      ? 'Добавляем...'
                      : isAdded
                      ? '✓ В каталоге'
                      : '+ Добавить в каталог'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
