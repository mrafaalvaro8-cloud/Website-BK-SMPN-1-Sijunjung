export type Role = 'siswa' | 'guru_bk' | 'guru';

export interface Profile {
  id: string;
  email: string;
  full_name: string | null;
  role: Role;
  class_id: string | null;
  created_at: string;
}

export interface Questionnaire {
  id: string;
  title: string;
  description: string | null;
  class_id: string | null;
  is_active: boolean;
  starts_at: string;
  ends_at: string | null;
  created_at: string;
}

export type QuestionType = 'text' | 'multiple_choice' | 'rating' | 'scale';

export interface Question {
  id: string;
  questionnaire_id: string;
  question_text: string;
  question_type: QuestionType;
  options: string[] | null;
  max_value: number | null;
  order_index: number;
}

export interface Appointment {
  id: string;
  student_id: string;
  counselor_id: string | null;
  title: string;
  description: string | null;
  preferred_date: string;
  preferred_time: string;
  status: 'pending' | 'approved' | 'rejected' | 'completed' | 'cancelled';
  counselor_notes: string | null;
  created_at: string;
}

export interface AnonymousQuestion {
  id: string;
  question_text: string;
  category: string | null;
  status: 'pending' | 'answered' | 'archived';
  counselor_answer: string | null;
  answered_at: string | null;
  created_at: string;
}

export interface CounselingSession {
  id: string;
  title: string;
  description: string | null;
  session_type: 'individual' | 'group';
  scheduled_at: string | null;
  completed_at: string | null;
  status: 'scheduled' | 'in_progress' | 'completed' | 'cancelled';
  notes: string | null;
}

export interface AttendanceRecord {
  id: string;
  student_id: string;
  class_id: string;
  attendance_date: string;
  status: 'hadir' | 'alpha' | 'sakit' | 'izin';
  noted_by: string | null;
}

export type NoteCategory = 'pelanggaran' | 'prestasi' | 'perlu_konseling' | 'lainnya';

export interface StudentNote {
  id: string;
  student_id: string;
  class_id: string | null;
  author_id: string;
  category: NoteCategory;
  note: string;
  created_at: string;
}

export interface Subject {
  id: string;
  name: string;
  order_index: number;
  created_at: string;
}

export interface TeachingAssignment {
  id: string;
  teacher_id: string;
  subject_id: string;
  class_id: string;
  created_at: string;
}

export type AssessmentType = 'tugas' | 'uh' | 'pts' | 'pas' | 'lainnya';

export const ASSESSMENT_TYPE_LABEL: Record<AssessmentType, string> = {
  tugas: 'Tugas',
  uh: 'UH',
  pts: 'PTS',
  pas: 'PAS',
  lainnya: 'Lainnya',
};

export interface Assessment {
  id: string;
  subject_id: string;
  class_id: string;
  teacher_id: string | null;
  title: string;
  type: AssessmentType;
  assessment_date: string;
  created_at: string;
}

export interface Grade {
  id: string;
  assessment_id: string;
  student_id: string;
  score: number;
  created_at: string;
  updated_at: string;
}
