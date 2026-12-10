import type { Metadata } from 'next';
import PageHeader from '@/components/layout/PageHeader';
import Reveal from '@/components/ui/Reveal';
import ReportForm from '@/components/report/ReportForm';
import { absoluteUrl } from '@/lib/utils/seoUtils';

export const metadata: Metadata = {
  title: 'الإبلاغ عن مشكلة أو اقتراح تعديل',
  description: 'وجدت خطأً في مقال أو مشكلةً في موقع التلغراف، أو لديك اقتراح؟ أخبرنا عبر هذا النموذج.',
  alternates: { canonical: absoluteUrl('/report') },
};

export default function ReportPage() {
  return (
    <div className="container mx-auto px-4 max-w-3xl py-12" dir="rtl">
      <PageHeader
        kicker="عينُ القارئ"
        title="الإبلاغ عن مشكلة أو اقتراح تعديل"
        subtitle="وجدت خطأً في مقال، أو صفحةً لا تعمل كما ينبغي، أو لديك فكرة لتحسين التلغراف؟ أخبرنا وستصل ملاحظتك إلى هيئة التحرير مباشرةً."
        crumbs={[{ label: 'الإبلاغ عن مشكلة' }]}
      />
      <Reveal>
        <ReportForm />
      </Reveal>
    </div>
  );
}
