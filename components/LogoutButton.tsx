'use client';

import { useRouter } from 'next/navigation';

export default function LogoutButton() {
  const router = useRouter();

  const handleLogout = async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    router.push('/');
    router.refresh();
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="min-h-[44px] px-4 py-2 text-sm border border-gray-300
        dark:border-slate-700 rounded-lg hover:bg-gray-100
        dark:hover:bg-slate-800 transition-colors cursor-pointer"
    >
      Выйти
    </button>
  );
}
