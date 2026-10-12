import { redirect } from 'next/navigation';

/** ระบบมีหน้า login เดียวที่ /login ของเว็บ (Account + Role) — หน้านี้พาไปที่นั่น */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ expired?: string }>;
}) {
  const { expired } = await searchParams;
  redirect(`${process.env.WEB_URL ?? 'http://localhost:3000'}/login${expired ? '?expired=1' : ''}`);
}
