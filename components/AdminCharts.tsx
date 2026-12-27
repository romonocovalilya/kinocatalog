'use client';

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
  Legend,
} from 'recharts';

interface GenreStat {
  name: string;
  count: number;
}

interface StatusStat {
  name: string;
  value: number;
}

const COLORS = ['#ea580c', '#f59e0b', '#10b981', '#3b82f6'];

export default function AdminCharts({
  genreStats,
  statusStats,
}: {
  genreStats: GenreStat[];
  statusStats: StatusStat[];
}) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Столбчатая диаграмма популярных жанров среди пользователей */}
      <div
        className="bg-white dark:bg-slate-900 border border-gray-200
          dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          Топ популярных жанров у пользователей
        </h2>

        {genreStats.length === 0 ? (
          <p className="text-sm text-gray-400 py-12 text-center">
            Недостаточно данных для графика
          </p>
        ) : (
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={genreStats}
                margin={{ top: 10, right: 10, left: -20, bottom: 20 }}
              >
                <XAxis
                  dataKey="name"
                  tick={{ fontSize: 12, fill: '#94a3b8' }}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    color: '#f8fafc',
                  }}
                />
                <Bar
                  dataKey="count"
                  name="Добавлений"
                  fill="#ea580c"
                  radius={[6, 6, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Круговая диаграмма распределения карточек по статусам */}
      <div
        className="bg-white dark:bg-slate-900 border border-gray-200
          dark:border-slate-800 rounded-xl p-6 space-y-4"
      >
        <h2 className="text-lg font-bold text-gray-900 dark:text-white">
          Распределение карточек по статусам
        </h2>

        {statusStats.every((s) => s.value === 0) ? (
          <p className="text-sm text-gray-400 py-12 text-center">
            Пока нет добавленных карточек
          </p>
        ) : (
          <div className="w-full h-72">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={statusStats}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={55}
                  outerRadius={90}
                  paddingAngle={4}
                >
                  {statusStats.map((entry, idx) => (
                    <Cell key={entry.name} fill={COLORS[idx % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#0f172a',
                    border: '1px solid #1e293b',
                    borderRadius: '8px',
                    color: '#f8fafc',
                  }}
                />
                <Legend />
              </PieChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
}
