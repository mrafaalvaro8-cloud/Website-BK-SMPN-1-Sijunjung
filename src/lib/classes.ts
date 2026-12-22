export const CLASSES = [
  { grade: 7, sections: ['1', '2', '3', '4'] },
  { grade: 8, sections: ['1', '2', '3', '4'] },
  { grade: 9, sections: ['1', '2', '3', '4', '5'] },
];

export function getAllClasses(): { id: string; name: string; grade: number; section: string }[] {
  return CLASSES.flatMap(({ grade, sections }) =>
    sections.map((s) => ({
      id: `${grade}.${s}`,
      name: `Kelas ${grade}.${s}`,
      grade,
      section: s,
    }))
  );
}

export function getClassLabel(id: string): string {
  if (/^(7\.[1-4]|8\.[1-4]|9\.[1-5])$/.test(id)) return `Kelas ${id}`;
  return id;
}

export function getClassesByGrade(grade: number): { id: string; name: string }[] {
  const cls = CLASSES.find((c) => c.grade === grade);
  if (!cls) return [];
  return cls.sections.map((s) => ({
    id: `${grade}.${s}`,
    name: `Kelas ${grade}.${s}`,
  }));
}
