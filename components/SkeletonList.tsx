type SkeletonListProps = {
  rows?: number;
  compact?: boolean;
  buttonPlaceholder?: boolean;
};

export default function SkeletonList({
  rows = 3,
  compact = false,
  buttonPlaceholder = false,
}: SkeletonListProps) {
  if (compact) {
    return (
      <div className="space-y-6" aria-hidden="true">
        {Array.from({ length: rows }).map((_, index) => (
          <div key={index} className="space-y-3">
            <div className="h-5 w-32 animate-pulse rounded-full bg-biru/10" />
            <div className="animate-pulse space-y-2 rounded-2xl border-2 border-biru/30 bg-white p-4 shadow-sm">
              <div className="h-5 w-2/3 rounded-full bg-biru/10" />
              <div className="h-4 w-1/2 rounded-full bg-biru/10" />
              <div className="flex gap-2 pt-1">
                <div className="h-12 w-24 rounded-xl bg-biru/10" />
                <div className="h-12 w-24 rounded-xl bg-biru/10" />
                <div className="ml-auto h-12 w-12 rounded-xl bg-biru/10" />
              </div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4" aria-hidden="true">
      <div className="h-8 w-44 animate-pulse rounded-full bg-biru/10" />
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className="animate-pulse space-y-3 rounded-2xl border-2 border-biru/30 bg-white p-6 shadow-sm"
        >
          <div className="h-6 w-2/3 rounded-full bg-biru/10" />
          <div className="h-8 w-1/3 rounded-full bg-biru/10" />
          <div className="flex items-center gap-2">
            <div className="h-5 w-24 rounded-full bg-biru/10" />
            <div className="h-7 w-28 rounded-full bg-biru/10" />
          </div>
          {buttonPlaceholder && (
            <>
              <div className="h-11 w-28 rounded-xl bg-biru/10" />
              <div className="h-20 w-full rounded-xl bg-hijau/10" />
            </>
          )}
        </div>
      ))}
    </div>
  );
}
