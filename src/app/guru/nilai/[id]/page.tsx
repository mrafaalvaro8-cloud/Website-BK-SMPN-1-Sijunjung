import GradeManager from '@/components/GradeManager';

export const dynamic = 'force-dynamic';

export default async function GuruAssessmentPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
      <GradeManager assessmentId={id} />
    </div>
  );
}
