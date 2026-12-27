import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Вход и регистрация аккаунта — KinoCatalog',
  description: 'Авторизуйтесь или создайте аккаунт для ведения личного каталога фильмов.',
};

export default function LoginLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
