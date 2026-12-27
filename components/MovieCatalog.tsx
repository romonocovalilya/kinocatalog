'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Menu, X, Plus } from 'lucide-react';

interface MovieItem {
  id: number;
  kinopoiskId: number;
  title: string;
  type: string;
  year?: number | null;
  genres?: string | null;
  ratingKp?: number | null;
  posterUrl?: string | null;
}

export default function MovieCatalog({
  initialMovies,
  isGuest = true,
}: {
  initialMovies: MovieItem[];
  isGuest?: boolean;
}) {
  const router = useRouter();

  const [films, setFilms] = useState<MovieItem[]>(initialMovies);
  const [selectedGenre, setSelectedGenre] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [sortBy, setSortBy] = useState<'RECENT' | 'RATING' | 'YEAR'>('RECENT');
  const [groupByGenre, setGroupByGenre] = useState<boolean>(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState<boolean>(false);

  // Восстанавливаем позицию прокрутки при возврате назад со страницы фильма
  useEffect(() => {
    const savedScroll = sessionStorage.getItem('catalog_scroll');
    if (savedScroll) {
      requestAnimationFrame(() => {
        window.scrollTo({ top: Number(savedScroll), behavior: 'instant' });
        sessionStorage.removeItem('catalog_scroll');
      });
    }
  }, []);

  // Подсчитываем количество фильмов в каждом жанре
  const genreCounts = films.reduce<Record<string, number>>((acc, film) => {
    if (!film.genres) return acc;
    const parts = film.genres
      .split(',')
      .map((g) => g.trim().toLowerCase())
      .filter(Boolean);

    parts.forEach((g) => {
      acc[g] = (acc[g] || 0) + 1;
    });
    return acc;
  }, {});

  const availableGenres = Object.entries(genreCounts).sort((a, b) => b[1] - a[1]);

  // Удаление карточки из личного каталога
  const handleRemoveFromCatalog = async (e: React.MouseEvent, movieId: number) => {
    e.preventDefault();
    e.stopPropagation();

    const res = await fetch('/api/library', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ movieId, status: 'REMOVE' }),
    });

    if (res.ok) {
      setFilms((prev) => prev.filter((f) => f.id !== movieId));
      router.refresh();
    }
  };

  // Фильтрация и сортировка карточек
  const filteredFilms = films
    .filter((film) => {
      const filmGenres = (film.genres || '').toLowerCase();
      const matchGenre = selectedGenre === 'ALL' || filmGenres.includes(selectedGenre);
      const matchType = typeFilter === 'ALL' || film.type === typeFilter;
      return matchGenre && matchType;
    })
    .sort((a, b) => {
      if (sortBy === 'RATING') return (b.ratingKp || 0) - (a.ratingKp || 0);
      if (sortBy === 'YEAR') return (b.year || 0) - (a.year || 0);
      return 0;
    });

  // Группировка карточек по жанрам (если включён чекбокс в бургер-меню)
  const groupedSections = availableGenres
    .filter(([genre]) => selectedGenre === 'ALL' || genre === selectedGenre)
    .map(([genre]) => ({
      genre,
      items: filteredFilms.filter((f) => (f.genres || '').toLowerCase().includes(genre)),
    }))
    .filter((section) => section.items.length > 0);

  // Рендер одной карточки каталога с сохранением позиции скролла перед переходом
  const renderCard = (film: MovieItem, index: number) => (
    <Link
      key={film.id}
      href={'/movies/' + film.id}
      onClick={() => sessionStorage.setItem('catalog_scroll', String(window.scrollY))}
      className="bg-white dark:bg-slate-900 border border-gray-200
        dark:border-slate-800 rounded-xl overflow-hidden shadow-sm
        hover:shadow-md hover:border-orange-500 transition-all
        flex flex-col relative group"
    >
      {!isGuest && (
        <button
          type="button"
          onClick={(e) => handleRemoveFromCatalog(e, film.id)}
          aria-label="Убрать из моего каталога"
          title="Убрать из моего каталога"
          className="absolute top-1 right-1 w-11 h-11 rounded-full bg-black/70
            text-white text-base flex items-center justify-center
            opacity-90 sm:opacity-0 sm:group-hover:opacity-100
            hover:bg-red-600 transition-opacity cursor-pointer z-10"
        >
          ×
        </button>
      )}

      {film.posterUrl && film.posterUrl.startsWith('http') ? (
        <div className="relative w-full h-72 bg-gray-200 dark:bg-slate-800">
          <Image
            src={film.posterUrl}
            alt={film.title}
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

      <div className="p-4 flex-1 flex flex-col justify-between space-y-2">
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
            {film.title}
          </h2>

          {film.genres && (
            <p
              className="text-xs text-gray-500 dark:text-slate-400
                line-clamp-1 mt-1 capitalize"
            >
              {film.genres}
            </p>
          )}
        </div>

        {film.ratingKp && (
          <div
            className="text-sm font-medium text-gray-700 dark:text-slate-300
              pt-2 border-t border-gray-100 dark:border-slate-800"
          >
            Рейтинг КП:{' '}
            <span className="text-orange-600 dark:text-orange-400 font-bold">
              {film.ratingKp}
            </span>
          </div>
        )}
      </div>
    </Link>
  );
  return (
    <div className="space-y-6">
      {/* Шапка каталога с кнопкой-бургером */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setIsDrawerOpen(true)}
            aria-label="Открыть меню жанров"
            title="Меню жанров и сортировки"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center
              rounded-lg border border-gray-300 dark:border-slate-700
              bg-white dark:bg-slate-900 text-gray-800 dark:text-slate-200
              hover:border-orange-500 hover:text-orange-600
              transition-colors cursor-pointer shrink-0"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
              {isGuest ? 'Популярные фильмы и сериалы' : 'Мой каталог фильмов и сериалов'}
            </h1>
            <p className="text-sm text-gray-500 dark:text-slate-400 mt-0.5">
              {isGuest ? 'В подборке' : 'Добавлено в каталог'}: {films.length}
              {selectedGenre !== 'ALL' && (
                <span className="ml-2 text-orange-600 dark:text-orange-400 font-medium capitalize">
                  • Жанр: {selectedGenre}
                </span>
              )}
            </p>
          </div>
        </div>

        <Link
          href="/search"
          className="min-h-[44px] px-4 py-2 bg-orange-600 text-white rounded-lg
            text-sm font-medium hover:bg-orange-500 transition-colors
            inline-flex items-center gap-1.5"
        >
          <Plus className="w-4 h-4" />
          <span>Найти медиа</span>
        </Link>
      </div>

      {/* Затемнение фона при открытом бургер-меню */}
      {isDrawerOpen && (
        <div
          onClick={() => setIsDrawerOpen(false)}
          className="fixed inset-0 bg-black/50 backdrop-blur-xs z-40 transition-opacity"
        />
      )}

      {/* Выдвижная боковая панель (Drawer) */}
      <aside
        className={`fixed top-0 left-0 h-full w-80 max-w-[85vw] bg-white dark:bg-slate-900
          border-r border-gray-200 dark:border-slate-800 shadow-2xl z-50
          flex flex-col transition-transform duration-300 ease-in-out ${
            isDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
      >
        <div className="p-4 border-b border-gray-200 dark:border-slate-800 flex items-center justify-between">
          <span className="font-bold text-lg text-gray-900 dark:text-white">
            Жанры и сортировка
          </span>
          <button
            type="button"
            onClick={() => setIsDrawerOpen(false)}
            aria-label="Закрыть меню"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center
              rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-slate-800
              transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-4 flex-1 overflow-y-auto space-y-6">
          {/* Переключатель разделения по жанрам */}
          <div className="space-y-2">
            <label
              className="flex items-center justify-between p-3 rounded-lg
                bg-orange-50 dark:bg-orange-950/30 border border-orange-200
                dark:border-orange-900/50 cursor-pointer select-none"
            >
              <span className="text-sm font-medium text-gray-900 dark:text-slate-100">
                Разделить по жанрам
              </span>
              <input
                type="checkbox"
                checked={groupByGenre}
                onChange={(e) => setGroupByGenre(e.target.checked)}
                className="w-4 h-4 accent-orange-600 rounded cursor-pointer"
              />
            </label>
          </div>

          {/* Тип и сортировка */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400">
              Фильтр и порядок
            </p>

            <select
              aria-label="Фильтр по типу"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-gray-300
                dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-950
                text-gray-900 dark:text-white cursor-pointer"
            >
              <option value="ALL">Все типы (Фильмы и сериалы)</option>
              <option value="FILM">Только фильмы</option>
              <option value="TV_SERIES">Только сериалы</option>
            </select>

            <select
              aria-label="Сортировка"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'RECENT' | 'RATING' | 'YEAR')}
              className="w-full min-h-[44px] px-3 py-2 text-sm border border-gray-300
                dark:border-slate-700 rounded-lg bg-gray-50 dark:bg-slate-950
                text-gray-900 dark:text-white cursor-pointer"
            >
              <option value="RECENT">По порядку добавления</option>
              <option value="RATING">По рейтингу КП</option>
              <option value="YEAR">По году выхода</option>
            </select>
          </div>

          {/* Список жанров */}
          <div className="space-y-1.5">
            <p className="text-xs font-semibold uppercase tracking-wider text-gray-400 mb-2">
              Жанры в каталоге
            </p>

            <button
              type="button"
              onClick={() => {
                setSelectedGenre('ALL');
                setIsDrawerOpen(false);
              }}
              className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium
                flex items-center justify-between transition-colors cursor-pointer ${
                  selectedGenre === 'ALL'
                    ? 'bg-orange-600 text-white'
                    : 'text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                }`}
            >
              <span>Все жанры</span>
              <span className="text-xs opacity-80">{films.length}</span>
            </button>

            {availableGenres.map(([genre, count]) => (
              <button
                key={genre}
                type="button"
                onClick={() => {
                  setSelectedGenre(genre);
                  setIsDrawerOpen(false);
                }}
                className={`w-full min-h-[44px] px-3 py-2 rounded-lg text-sm font-medium
                  capitalize flex items-center justify-between transition-colors cursor-pointer ${
                    selectedGenre === genre
                      ? 'bg-orange-600 text-white'
                      : 'text-gray-700 dark:text-slate-300 hover:bg-gray-100 dark:hover:bg-slate-800'
                  }`}
              >
                <span>{genre}</span>
                <span className="text-xs opacity-80">{count}</span>
              </button>
            ))}
          </div>
        </div>
      </aside>

      {/* Вывод карточек */}
      {films.length === 0 ? (
        <div
          className="border-2 border-dashed border-gray-300 dark:border-slate-800
            bg-white/50 dark:bg-slate-900/40 rounded-xl p-12 text-center
            text-gray-500 dark:text-slate-400"
        >
          Ваш личный каталог пока пуст. Перейдите во вкладку «Найти медиа», чтобы выбрать и добавить фильмы или сериалы.
        </div>
      ) : filteredFilms.length === 0 ? (
        <div
          className="border-2 border-dashed border-gray-300 dark:border-slate-800
            bg-white/50 dark:bg-slate-900/40 rounded-xl p-12 text-center
            text-gray-500 dark:text-slate-400"
        >
          В выбранном жанре или типе пока нет добавленных карточек.
        </div>
      ) : groupByGenre ? (
        <div className="space-y-8">
          {groupedSections.map((section) => (
            <section key={section.genre} className="space-y-3">
              <div className="flex items-center gap-2 border-b border-gray-200 dark:border-slate-800 pb-2">
                <h2 className="text-lg font-bold capitalize text-gray-900 dark:text-white">
                  {section.genre}
                </h2>
                <span className="text-xs px-2 py-0.5 rounded-full bg-orange-100 dark:bg-orange-950 text-orange-700 dark:text-orange-400 font-semibold">
                  {section.items.length}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
                {section.items.map((film, idx) => renderCard(film, idx))}
              </div>
            </section>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-6">
          {filteredFilms.map((film, idx) => renderCard(film, idx))}
        </div>
      )}
    </div>
  );
}
