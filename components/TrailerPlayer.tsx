'use client';

import { useState } from 'react';
import { Play, ExternalLink, Search } from 'lucide-react';

export interface VideoItem {
  url: string;
  name: string;
  site: string;
}

// Преобразует ссылки YouTube, Rutube и VK Видео в embed-ссылки для <iframe>
// (widgets.kinopoisk.ru блокирует X-Frame-Options, поэтому его открываем по кнопке)
function getEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);

    // YouTube
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return ['https://youtube.com', 'embed', v].join('/');
      if (parsed.pathname.startsWith('/embed/')) return url;
    }
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.slice(1);
      if (id) return ['https://youtube.com', 'embed', id].join('/');
    }

    // Rutube
    if (parsed.hostname.includes('rutube.ru')) {
      const match = parsed.pathname.match(/\/video\/([a-zA-Z0-9_-]+)/);
      if (match) return ['https://rutube.ru', 'play', 'embed', match[1]].join('/');
    }

    // VK Video
    if (parsed.hostname.includes('vk.com') || parsed.hostname.includes('vkvideo.ru')) {
      const match = parsed.pathname.match(/video(-?\d+)_(\d+)/);
      if (match) {
        return (
          'https://vk.com' +
          '/video_ext.php?oid=' +
          match[1] +
          '&id=' +
          match[2] +
          '&hd=2'
        );
      }
    }

    return null;
  } catch {
    return null;
  }
}

export default function TrailerPlayer({
  videos,
  movieTitle,
}: {
  videos: VideoItem[];
  movieTitle?: string;
}) {
  // Поднимаем ролики, которые можно встроить в плеер (YouTube/Rutube/VK), наверх списка
  const sortedVideos = [...(videos || [])].sort((a, b) => {
    const aEmbed = getEmbedUrl(a.url) ? 1 : 0;
    const bEmbed = getEmbedUrl(b.url) ? 1 : 0;
    return bEmbed - aEmbed;
  });

  const [selectedIndex, setSelectedIndex] = useState(0);

  if (sortedVideos.length === 0) return null;

  const current = sortedVideos[selectedIndex] || sortedVideos[0];
  const embedUrl = getEmbedUrl(current.url);
  const vkSearchUrl = movieTitle
    ? 'https://vkvideo.ru' + '/?q=' + encodeURIComponent(movieTitle + ' трейлер')
    : null;

  return (
    <section className="space-y-4 pt-4 border-t border-gray-200 dark:border-slate-800">
      {/* Заголовок блока и ссылки на источник / поиск в VK Видео */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2
          className="text-xl font-bold text-gray-900 dark:text-white
            flex items-center gap-2"
        >
          <Play className="w-5 h-5 text-orange-600 fill-orange-600" />
          <span>Трейлеры и видео ({sortedVideos.length})</span>
        </h2>

        <div className="flex flex-wrap items-center gap-4 text-sm">
          {vkSearchUrl && (
            <a
              href={vkSearchUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5
                text-blue-600 dark:text-blue-400 hover:underline"
            >
              <Search className="w-4 h-4" />
              <span>Смотреть в VK Видео</span>
            </a>
          )}

          <a
            href={current.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5
              text-orange-600 dark:text-orange-400 hover:underline"
          >
            <span>Открыть источник</span>
            <ExternalLink className="w-4 h-4" />
          </a>
        </div>
      </div>

      {/* Переключатель между роликами */}
      {sortedVideos.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {sortedVideos.map((v, idx) => (
            <button
              key={`${v.url}-${idx}`}
              type="button"
              onClick={() => setSelectedIndex(idx)}
              className={`min-h-[40px] px-3 py-1.5 rounded-lg text-xs font-medium
                border transition-colors cursor-pointer ${
                  idx === selectedIndex
                    ? 'bg-orange-600 text-white border-orange-600'
                    : 'bg-white dark:bg-slate-900 border-gray-200 dark:border-slate-800 hover:border-orange-500'
                }`}
            >
              {v.name || `Видео ${idx + 1}`}
            </button>
          ))}
        </div>
      )}

      {/* Встроенный плеер <iframe> или карточка перехода без ошибки X-Frame-Options */}
      {embedUrl ? (
        <div
          className="relative w-full aspect-video rounded-xl overflow-hidden
            bg-black border border-gray-200 dark:border-slate-800 shadow-sm"
        >
          <iframe
            src={embedUrl}
            title={current.name || 'Трейлер'}
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full border-0"
          />
        </div>
      ) : (
        <div
          className="p-6 rounded-xl bg-white dark:bg-slate-900
            border border-gray-200 dark:border-slate-800
            flex flex-wrap items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <p className="font-semibold text-gray-900 dark:text-white">
              {current.name}
            </p>
            <p className="text-xs text-gray-500 dark:text-slate-400">
              Правообладатель ограничил встраивание плеера — ролик откроется в новой вкладке.
            </p>
          </div>

          <a
            href={current.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 min-h-[44px] px-5 py-2.5
              bg-orange-600 text-white text-sm font-medium rounded-lg
              hover:bg-orange-500 transition-colors"
          >
            <Play className="w-4 h-4" />
            <span>Смотреть трейлер ↗</span>
          </a>
        </div>
      )}
    </section>
  );
}
