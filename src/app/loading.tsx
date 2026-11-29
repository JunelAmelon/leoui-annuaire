import PageLoader from '@/components/loaders/PageLoader';

export default function Loading() {
  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[#FAF6F8]">
      <PageLoader variant="rings" />
    </div>
  );
}
