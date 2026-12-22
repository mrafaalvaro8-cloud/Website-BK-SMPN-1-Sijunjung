'use client';

import AttendanceManager from '@/components/AttendanceManager';
import { getAllClasses } from '@/lib/classes';

export default function CounselorAttendancePage() {
  const classes = getAllClasses().map((c) => ({ id: c.id, name: c.name }));
  return (
    <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <h1 className="text-xl sm:text-2xl font-bold mb-4 sm:mb-6">Absensi &amp; EWS</h1>
      <AttendanceManager classes={classes} />
    </div>
  );
}
