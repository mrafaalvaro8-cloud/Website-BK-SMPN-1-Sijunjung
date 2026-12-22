import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/supabase/server';
import GuruWorkspace, { type GuruTab } from '@/components/GuruWorkspace';

export const dynamic = 'force-dynamic';

export default async function GuruPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string | string[] }>;
}) {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  const { tab } = await searchParams;
  const initialTab: GuruTab = (Array.isArray(tab) ? tab[0] : tab) === 'mapel' ? 'mapel' : 'kelas';
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold">Guru</h1>
        <p className="text-sm text-gray-500 mt-1">
          Tab Kelas untuk absensi, rekap nilai, dan catatan kelas; tab Mapel untuk nilai mapel yang Anda ajar.
        </p>
      </div>
      <GuruWorkspace profile={profile} initialTab={initialTab} />
    </div>
  );
}
