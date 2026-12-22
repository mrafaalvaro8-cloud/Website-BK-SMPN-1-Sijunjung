'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import AttendanceManager from '@/components/AttendanceManager';
import ClassAttendanceRecap from '@/components/ClassAttendanceRecap';
import ClassGradeRecap from '@/components/ClassGradeRecap';
import ClassNotes from '@/components/ClassNotes';
import SubjectWorkspace from '@/components/SubjectWorkspace';
import { getClassLabel } from '@/lib/classes';
import type { Profile } from '@/lib/types';

export type GuruTab = 'kelas' | 'mapel';

const TABS: { id: GuruTab; label: string }[] = [
  { id: 'kelas', label: 'Kelas' },
  { id: 'mapel', label: 'Mapel' },
];

export default function GuruWorkspace({ profile, initialTab }: { profile: Profile; initialTab: GuruTab }) {
  const router = useRouter();
  const [tab, setTab] = useState<GuruTab>(initialTab);
  const [attendanceVersion, setAttendanceVersion] = useState(0);
  const tabRefs = useRef<Record<GuruTab, HTMLButtonElement | null>>({ kelas: null, mapel: null });

  useEffect(() => {
    setTab(initialTab);
  }, [initialTab]);

  const selectTab = (next: GuruTab) => {
    setTab(next);
    router.replace(next === 'mapel' ? '/guru?tab=mapel' : '/guru', { scroll: false });
  };

  const onTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const index = TABS.findIndex((t) => t.id === tab);
    const next = e.key === 'Home'
      ? TABS[0].id
      : e.key === 'End'
        ? TABS[TABS.length - 1].id
        : TABS[(index + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length].id;
    selectTab(next);
    tabRefs.current[next]?.focus();
  };

  return (
    <div>
      <div
        role="tablist"
        aria-label="Menu Guru"
        className="inline-flex w-full sm:w-auto bg-white border border-slate-200 rounded-xl p-1 gap-1 mb-4 sm:mb-6"
      >
        {TABS.map((t) => {
          const selected = tab === t.id;
          return (
            <button
              key={t.id}
              ref={(el) => {
                tabRefs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => selectTab(t.id)}
              onKeyDown={onTabKeyDown}
              className={`flex-1 sm:flex-none inline-flex items-center justify-center min-h-11 sm:min-h-10 px-5 rounded-lg text-sm font-medium transition-colors ${
                selected
                  ? 'bg-blue-600 text-white shadow-sm'
                  : 'text-slate-600 hover:bg-slate-100 active:bg-slate-200'
              }`}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      <div
        role="tabpanel"
        id="panel-kelas"
        aria-labelledby="tab-kelas"
        hidden={tab !== 'kelas'}
        className="space-y-6 sm:space-y-8"
      >
        {profile.class_id ? (
          <>
            <div>
              <h2 className="text-lg sm:text-xl font-bold">{getClassLabel(profile.class_id)}</h2>
              <p className="text-sm text-gray-500 mt-1">
                Isi absensi harian, lihat rekap absensi dan nilai kelas, serta tulis catatan siswa.
              </p>
            </div>

            <section>
              <h3 className="font-semibold text-gray-900 mb-3">Absensi Harian</h3>
              <AttendanceManager
                classes={[{ id: profile.class_id, name: getClassLabel(profile.class_id) }]}
                fixedClassId={profile.class_id}
                allowDelete={false}
                onChanged={() => setAttendanceVersion((v) => v + 1)}
              />
            </section>

            <ClassAttendanceRecap classId={profile.class_id} refreshToken={attendanceVersion} />

            <ClassGradeRecap classId={profile.class_id} />

            <ClassNotes profile={profile} />
          </>
        ) : (
          <div className="bg-amber-50 border border-amber-200 rounded-xl p-4 sm:p-5">
            <p className="text-sm text-amber-800">
              Anda belum terdaftar sebagai guru kelas. Hubungi Guru BK bila Anda mengelola kelas tertentu.
            </p>
            <p className="text-sm text-amber-800 mt-1">
              Anda tetap dapat mengisi nilai mapel yang ditugaskan di tab Mapel.
            </p>
            <button
              type="button"
              onClick={() => selectTab('mapel')}
              className="mt-3 inline-flex items-center justify-center min-h-11 sm:min-h-10 px-4 py-2 bg-white border border-amber-300 text-amber-900 text-sm font-medium rounded-lg hover:bg-amber-100 active:bg-amber-200 transition-colors"
            >
              Buka Tab Mapel
            </button>
          </div>
        )}
      </div>

      <div role="tabpanel" id="panel-mapel" aria-labelledby="tab-mapel" hidden={tab !== 'mapel'}>
        <SubjectWorkspace />
      </div>
    </div>
  );
}
