// Loading placeholder for the summary card body, shaped like its two columns.
export default function SummarySkeleton() {
  return (
    <>
      <div className="today-range" aria-hidden="true">
        <span className="skeleton skeleton-label" />
        <span className="skeleton skeleton-metric" />
        <span className="skeleton skeleton-detail" />
      </div>
      <div className="today-stats" aria-hidden="true">
        {Array.from({ length: 3 }, (_, index) => (
          <div className="today-stat" key={index}>
            <span className="skeleton skeleton-label" />
            <span className="skeleton skeleton-detail" />
          </div>
        ))}
      </div>
    </>
  );
}
