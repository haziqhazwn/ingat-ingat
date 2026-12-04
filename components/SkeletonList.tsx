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
  const titleHeight = compact ? "h-5" : "h-7";
  const metaHeight = compact ? "h-4" : "h-5";
  const cardPadding = compact ? "p-4" : "p-6";
  const cardRadius = compact ? "rounded-2xl" : "rounded-3xl";

  return (
    <div className="space-y-4" aria-hidden="true">
      {Array.from({ length: rows }).map((_, index) => (
        <div
          key={index}
          className={`animate-pulse space-y-3 bg-white ring-1 ring-biru/10 ${cardPadding} ${cardRadius}`}
        >
          <div
            className={`${titleHeight} w-2/3 rounded-full bg-biru/10`}
          />
          <div className={`${metaHeight} w-1/3 rounded-full bg-biru/10`} />
          {buttonPlaceholder && (
            <div className="h-20 w-full rounded-2xl bg-hijau/10" />
          )}
        </div>
      ))}
    </div>
  );
}
