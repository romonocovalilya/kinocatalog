'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';

interface RelatedItem {
  filmId: number;
  nameRu?: string;
  nameOriginal?: string;
  posterUrlPreview?: string;
  relationType?: string;
}

const RELATION_LABELS: Record<string, string> = {
  SEQUEL: 'Сиквел',
  PREQUEL: 'Приквел',
  REMAKE: 'Ремейк',
  UNKNOWN: 'Связанное',
};

export default function SequelsAndPrequels({ items }: { items: RelatedItem[] }) {
  const router = useRouter();
  const [openingId, setOpeningId] = useState<number | null>(null);

  // Загружает и открывает карточку выбранного сиквела или приквела
  const handleOpenRelated = async (kpId: number) => {
    if (openingId !== null) return;
    setOpeningId(kpId);
    try {
      const res = await fetch('/api/movies/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kinopoiskId: kpId, addToCatalog: false }),
      });
      const saved = await res.json();
      if (res.ok && saved.id) {
        router.push('/movies/' + saved.id);
      }
    } finally {
      setOpeningId(null);
    }
  };

  return (
    <section className="space-y-4 pt-4 border-t border-gray-200 dark:border-slate-800">
      <div className="flex items-center gap-2">
        <h2 className="text-xl font-bold text-gray-900 dark:text-white">
          Сиквелы и приквелы
        </h2>
        <span className="text-sm font-semibold text-gray-400">{items.length}</span>
      </div>

      {/* Сетка связанных частей франшизы */}
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-4">
        {items.map((item) => {
          const title = item.nameRu || item.nameOriginal || 'Без названия';
          const badge = RELATION_LABELS[item.relationType || ''] || 'Часть серии';

          return (
            <button
              key={item.filmId}
              type="button"
              onClick={() => handleOpenRelated(item.filmId)}
              className="text-left bg-white dark:bg-slate-900
                border border-gray-200 dark:border-slate-800 rounded-xl
                overflow-hidden shadow-sm hover:border-orange-500
                transition-all flex flex-col relative cursor-pointer"
            >
              {openingId === item.filmId && (
                <div
                  className="absolute inset-0 bg-black/60 flex items-center
                    justify-center text-white text-xs font-medium z-10"
                >
                  Открываем...
                </div>
              )}

              {item.posterUrlPreview ? (
                <div className="relative w-full h-56 bg-gray-200 dark:bg-slate-800">
                  <Image
                    src={item.posterUrlPreview}
                    alt={title}
                    fill
                    sizes="(max-width: 640px) 50vw, 20vw"
                    className="object-cover"
                  />
                </div>
              ) : (
                <div
                  className="w-full h-56 bg-gray-200 dark:bg-slate-800
                    flex items-center justify-center text-xs text-gray-400"
                >
                  Нет постера
                </div>
              )}

              <div className="p-3 space-y-1">
                <span
                  className="text-[11px] font-semibold
                    text-orange-600 dark:text-orange-400 uppercase"
                >
                  {badge}
                </span>
                <p className="text-sm font-bold text-gray-900 dark:text-slate-100 line-clamp-2">
                  {title}
                </p>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
