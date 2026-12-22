'use client';

import { createClient } from '@/lib/supabase/client';

export default function LogoutButton({ label = 'Keluar' }: { label?: string }) {
  const supabase = createClient();

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
    } finally {
      // Full page load clears any cached authenticated route or stale cookie.
      window.location.replace('/login');
    }
  };

  return (
    <button
      type="button"
      onClick={handleLogout}
      className="inline-flex items-center justify-center min-h-11 sm:min-h-10 px-3 text-sm bg-red-600 hover:bg-red-700 active:bg-red-800 text-white rounded-lg transition-colors shrink-0"
    >
      {label}
    </button>
  );
}
