import "./MediaCatalog.css";

export function SkeletonBlock({ className = "" }: { className?: string }) {
  return <span className={`loading-skeleton ${className}`} aria-hidden="true" />;
}

export function MediaGridSkeleton({ count = 8 }: { count?: number }) {
  return (
    <div className="media-grid media-grid--skeleton" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <div className="media-skeleton-card" key={index}>
          <SkeletonBlock className="media-skeleton-card__poster" />
          <SkeletonBlock className="media-skeleton-card__line" />
        </div>
      ))}
    </div>
  );
}

export function DetailPageSkeleton() {
  return (
    <div className="media-detail__hero media-detail__skeleton" role="status" aria-busy="true">
      <SkeletonBlock className="media-detail__skeleton-poster" />
      <div className="media-detail__skeleton-copy">
        <SkeletonBlock className="media-detail__skeleton-title" />
        <SkeletonBlock className="media-detail__skeleton-line" />
        <SkeletonBlock className="media-detail__skeleton-line" />
        <SkeletonBlock className="media-detail__skeleton-line media-detail__skeleton-line--short" />
        <SkeletonBlock className="media-detail__skeleton-info" />
      </div>
    </div>
  );
}

export function ChapterListSkeleton({ count = 6 }: { count?: number }) {
  return (
    <ol className="manga-chapters manga-chapters--skeleton" role="status" aria-busy="true">
      {Array.from({ length: count }, (_, index) => (
        <li key={index}>
          <SkeletonBlock className="media-detail__skeleton-line" />
          <SkeletonBlock className="media-detail__skeleton-line media-detail__skeleton-line--short" />
        </li>
      ))}
    </ol>
  );
}

export function ReaderPageSkeleton() {
  return (
    <div className="reader-skeleton" role="status" aria-busy="true">
      <SkeletonBlock className="media-detail__skeleton-title" />
      <SkeletonBlock className="reader-skeleton__controls" />
      <SkeletonBlock className="reader-skeleton__page" />
    </div>
  );
}
