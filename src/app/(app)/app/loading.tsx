import { Skeleton } from '@/components/ui/Skeleton';

export default function AppLoading() {
  return (
    <div className="p-6 space-y-4" aria-label="Loading" role="status">
      {/* Skeleton representing page header */}
      <Skeleton variant="line" height="32px" width="260px" className="mb-6" />

      {/* Skeleton rows */}
      <div className="space-y-3">
        {Array.from({ length: 5 }).map((_, i) => (
          <Skeleton key={i} variant="line" height="48px" />
        ))}
      </div>
    </div>
  );
}
