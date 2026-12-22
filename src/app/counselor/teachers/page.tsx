'use client';

import { useCallback, useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { getAllClasses } from '@/lib/classes';
import SubjectManager from '@/components/SubjectManager';
import type { Profile, Role } from '@/lib/types';

const classes = getAllClasses();

const ROLE_OPTIONS: { value: Role; label: string }[] = [
  { value: 'siswa', label: 'Siswa' },
  { value: 'guru', label: 'Guru' },
  { value: 'guru_bk', label: 'Guru BK' },
];

function roleHasClass(role: Role): boolean {
  return role === 'siswa' || role === 'guru';
}

type Draft = { role: Role; class_id: string; full_name: string };

export default function TeachersPage() {
  const supabase = createClient();
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<'all' | Role>('all');
  const [loading, setLoading] = useState(true);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [subjectRefresh, setSubjectRefresh] = useState(0);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(async () => {
    setError('');
    const [{ data: authData }, { data, error: loadError }] = await Promise.all([
      supabase.auth.getUser(),
      supabase.from('profiles').select('*').order('role').order('full_name'),
    ]);
    setCurrentUserId(authData.user?.id ?? null);
    if (loadError) {
      setError(`Gagal memuat pengguna: ${loadError.message}`);
      setLoading(false);
      return;
    }
    const list = (data as Profile[] | null) ?? [];
    setProfiles(list);
    const nextDrafts: Record<string, Draft> = {};
    for (const p of list) {
      nextDrafts[p.id] = { role: p.role, class_id: p.class_id ?? '', full_name: p.full_name ?? '' };
    }
    setDrafts(nextDrafts);
    setLoading(false);
  }, [supabase]);

  useEffect(() => {
    load();
  }, [load]);

  const updateDraft = (id: string, patch: Partial<Draft>) => {
    setDrafts((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } }));
  };

  const changeRole = (id: string, role: Role) => {
    setDrafts((prev) => {
      const current = prev[id];
      if (!current) return prev;
      return {
        ...prev,
        [id]: { ...current, role, class_id: roleHasClass(role) ? current.class_id : '' },
      };
    });
  };

  const save = async (profile: Profile) => {
    const draft = drafts[profile.id];
    if (!draft) return;
    setError('');
    setInfo('');
    const fullName = draft.full_name.trim();
    if (!fullName) {
      setError('Nama pengguna tidak boleh kosong.');
      return;
    }
    setSavingId(profile.id);
    const keepsClass = roleHasClass(draft.role);
    const { error: rpcError } = await supabase.rpc('admin_update_profile', {
      p_profile_id: profile.id,
      p_role: draft.role,
      p_class_id: keepsClass ? draft.class_id : '',
      p_full_name: fullName,
    });
    setSavingId(null);
    if (rpcError) {
      setError(`Gagal menyimpan ${profile.email}: ${rpcError.message}`);
      return;
    }
    const savedClass = keepsClass ? draft.class_id || null : null;
    setProfiles((prev) =>
      prev.map((p) =>
        p.id === profile.id
          ? { ...p, role: draft.role, class_id: savedClass, full_name: fullName }
          : p
      )
    );
    setDrafts((prev) => ({
      ...prev,
      [profile.id]: { role: draft.role, class_id: savedClass ?? '', full_name: fullName },
    }));
    setSubjectRefresh((n) => n + 1);
    setInfo(`Perubahan untuk ${profile.email} tersimpan.`);
  };

  const counts: Record<'all' | Role, number> = {
    all: profiles.length,
    siswa: profiles.filter((p) => p.role === 'siswa').length,
    guru: profiles.filter((p) => p.role === 'guru').length,
    guru_bk: profiles.filter((p) => p.role === 'guru_bk').length,
  };
  const filtered = roleFilter === 'all' ? profiles : profiles.filter((p) => p.role === roleFilter);
  const filters: { value: 'all' | Role; label: string }[] = [
    { value: 'all', label: 'Semua' },
    { value: 'guru_bk', label: 'Guru BK' },
    { value: 'guru', label: 'Guru' },
    { value: 'siswa', label: 'Siswa' },
  ];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <div className="mb-4 sm:mb-6">
        <h1 className="text-xl sm:text-2xl font-bold">Guru &amp; Kelas</h1>
        <p className="text-sm text-gray-500 mt-1">
          Atur peran, kelas, dan nama tampilan pengguna. Akun baru otomatis menjadi siswa. Guru boleh diberi kelas dan sekaligus mengajar mapel lewat penugasan di bagian bawah.
        </p>
      </div>

      {error && (
        <p className="mb-4 text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-2" aria-live="polite">{error}</p>
      )}
      {info && (
        <p className="mb-4 text-sm text-green-700 bg-green-50 border border-green-200 rounded-lg px-4 py-2" aria-live="polite">{info}</p>
      )}

      <div className="mb-4 sm:mb-6 flex gap-2 flex-wrap">
        {filters.map((f) => (
          <button
            key={f.value}
            type="button"
            onClick={() => setRoleFilter(f.value)}
            aria-pressed={roleFilter === f.value}
            className={`min-h-11 sm:min-h-10 px-3 py-2 rounded-lg text-sm transition-colors ${
              roleFilter === f.value
                ? 'bg-blue-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50 active:bg-gray-100'
            }`}
          >
            {f.label} <span className="text-xs opacity-70">({counts[f.value]})</span>
          </button>
        ))}
      </div>

      {loading ? (
        <p className="text-gray-500">Memuat…</p>
      ) : filtered.length === 0 ? (
        <p className="text-gray-500">Belum ada pengguna pada filter ini.</p>
      ) : (
        <div className="space-y-3">
          {filtered.map((p) => {
            const draft = drafts[p.id];
            if (!draft) return null;
            const isSelf = p.id === currentUserId;
            const saved = draft.role === p.role && draft.class_id === (p.class_id ?? '') && draft.full_name.trim() === (p.full_name ?? '');
            return (
              <div key={p.id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-center gap-2 flex-wrap mb-3">
                  <span className="text-sm font-medium text-gray-700 break-all">{p.email}</span>
                  {isSelf && <span className="text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded-full">Akun Anda</span>}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="block text-xs">
                    <span className="text-gray-500 font-medium">Nama</span>
                    <input
                      className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm"
                      value={draft.full_name}
                      onChange={(e) => updateDraft(p.id, { full_name: e.target.value })}
                      aria-label={`Nama ${p.email}`}
                      placeholder="Nama lengkap"
                    />
                  </label>
                  <label className="block text-xs">
                    <span className="text-gray-500 font-medium">Peran</span>
                    <select
                      className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm disabled:bg-gray-100 disabled:text-gray-500"
                      value={draft.role}
                      onChange={(e) => changeRole(p.id, e.target.value as Role)}
                      disabled={isSelf}
                      aria-label={`Peran ${p.email}`}
                    >
                      {ROLE_OPTIONS.map((r) => (
                        <option key={r.value} value={r.value}>{r.label}</option>
                      ))}
                    </select>
                    {isSelf && <span className="block text-xs text-gray-500 mt-1">Peran akun sendiri dikunci.</span>}
                  </label>
                  <label className="block text-xs">
                    <span className="text-gray-500 font-medium">Kelas</span>
                    <select
                      className="mt-1 w-full border border-gray-300 bg-white text-gray-900 rounded-lg px-3 py-2.5 sm:py-2 text-sm disabled:bg-gray-100 disabled:text-gray-500"
                      value={roleHasClass(draft.role) ? draft.class_id : ''}
                      onChange={(e) => updateDraft(p.id, { class_id: e.target.value })}
                      disabled={isSelf || !roleHasClass(draft.role)}
                      aria-label={`Kelas ${p.email}`}
                    >
                      <option value="">
                        {draft.role === 'guru_bk' ? 'Tidak perlu kelas' : draft.role === 'guru' ? 'Tidak menjadi guru kelas' : 'Belum memilih'}
                      </option>
                      {classes.map((c) => (
                        <option key={c.id} value={c.id}>{c.name}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <div className="mt-3 flex justify-end">
                  <button
                    type="button"
                    onClick={() => save(p)}
                    disabled={savingId === p.id || saved}
                    className="w-full sm:w-auto inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 active:bg-blue-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                  >
                    {savingId === p.id ? 'Menyimpan…' : 'Simpan'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <p className="text-xs text-gray-500 mt-4">
        Guru dengan kelas mengelola absensi, rekap nilai, dan catatan kelasnya. Semua guru dapat mengajar mapel lewat penugasan di bawah. Siswa tetap dapat memilih atau mengganti kelasnya sendiri di dashboard.
      </p>

      <SubjectManager refreshToken={subjectRefresh} />
    </div>
  );
}
