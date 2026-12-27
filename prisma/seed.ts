import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { PrismaPg } from '@prisma/adapter-pg';
import { Pool } from 'pg';
import bcrypt from 'bcryptjs';

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});
const adapter = new PrismaPg(pool);
const prisma = new PrismaClient({ adapter });

const KP_HOST = 'https://kinopoiskapiunofficial.tech';

const POPULAR_KP_IDS = [
  301, 447301, 258687, 464963, 404900, 326,
  435, 535341, 42664, 1143242, 79848, 685246,
];

const API_HEADERS = {
  'X-API-KEY': process.env.KINOPOISK_API_KEY || '',
  'Content-Type': 'application/json',
};

function cleanHtml(html: string) {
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

async function main() {
  const adminHash = await bcrypt.hash('admin123', 10);
  const kpBotHash = await bcrypt.hash('kp_reviews_system', 10);

  await prisma.user.upsert({
    where: { email: 'admin@test.ru' },
    update: {},
    create: {
      email: 'admin@test.ru',
      name: 'Администратор',
      passwordHash: adminHash,
      role: 'ADMIN',
    },
  });

  const kpUser = await prisma.user.upsert({
    where: { email: 'kinopoisk@import.local' },
    update: {},
    create: {
      email: 'kinopoisk@import.local',
      name: 'Кинопоиск',
      passwordHash: kpBotHash,
      role: 'USER',
    },
  });

  for (const kpId of POPULAR_KP_IDS) {
    const filmUrl = [KP_HOST, 'api', 'v2.2', 'films', String(kpId)].join('/');
    const filmRes = await fetch(filmUrl, { headers: API_HEADERS });

    if (!filmRes.ok) continue;
    const d = await filmRes.json();

    const genresList = Array.isArray(d.genres)
      ? d.genres.map((g: { genre: string }) => g.genre).join(', ')
      : null;

    const defaultWebUrl = ['https://kinopoisk.ru', 'film', String(kpId), ''].join('/');

    const movie = await prisma.movie.upsert({
      where: { kinopoiskId: kpId },
      update: {},
      create: {
        kinopoiskId: kpId,
        title: d.nameRu || d.nameOriginal || 'Без названия',
        type: d.type || 'FILM',
        year: d.year || null,
        genres: genresList,
        ratingKp: d.ratingKinopoisk || null,
        posterUrl: d.posterUrlPreview || d.posterUrl || null,
        description: d.description || d.shortDescription || null,
        webUrl: d.webUrl || defaultWebUrl,
      },
    });

    const hasKpReviews = await prisma.review.count({
      where: { movieId: movie.id, userId: kpUser.id },
    });

    if (hasKpReviews === 0) {
      const revUrl =
        [KP_HOST, 'api', 'v2.2', 'films', String(kpId), 'reviews'].join('/') +
        '?page=1&order=DATE_DESC';

      const revRes = await fetch(revUrl, { headers: API_HEADERS });

      if (revRes.ok) {
        const revData = await revRes.json();
        const kpReviews = (revData.items || []).slice(0, 2);

        for (const item of kpReviews) {
          const score = item.type === 'POSITIVE' ? 9 : item.type === 'NEGATIVE' ? 3 : 6;
          const authorPrefix = item.author ? `[${item.author}]: ` : '';
          const cleanDescription = cleanHtml(item.description || '');
          const cleanText = (authorPrefix + cleanDescription).slice(0, 950);

          if (cleanDescription) {
            await prisma.review.create({
              data: {
                userId: kpUser.id,
                movieId: movie.id,
                rating: score,
                text: cleanText,
              },
            });
          }
        }
      }
    }
  }
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
