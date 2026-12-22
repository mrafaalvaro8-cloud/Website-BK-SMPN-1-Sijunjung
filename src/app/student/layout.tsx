import { redirect } from 'next/navigation';
import { getProfile } from '@/lib/supabase/server';
import AppHeader from '@/components/AppHeader';
import { ROLE_LABEL, navLinksFor } from '@/lib/nav';

export const dynamic = 'force-dynamic';

export default async function StudentLayout({ children }: { children: React.ReactNode }) {
  const profile = await getProfile();
  if (!profile) redirect('/login');
  if (profile.role !== 'siswa') redirect('/dashboard');
  return (
    <div className="min-h-screen bg-slate-50">
      <AppHeader
        roleLabel={ROLE_LABEL[profile.role]}
        displayName={profile.full_name || profile.email}
        links={navLinksFor(profile.role)}
      />
      <main className="pb-[env(safe-area-inset-bottom)]">{children}</main>
    </div>
  );
}
