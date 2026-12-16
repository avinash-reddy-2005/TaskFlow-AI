export const CardSkeleton = ({ height = 110 }) => (
  <div className="card">
    <div className="skeleton" style={{ height: 16, width: '40%', marginBottom: 12 }} />
    <div className="skeleton" style={{ height: height - 48, width: '100%' }} />
  </div>
);

export const ListSkeleton = ({ rows = 4 }) => (
  <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
    {Array.from({ length: rows }).map((_, i) => (
      <div key={i} className="card" style={{ padding: 16 }}>
        <div className="skeleton" style={{ height: 18, width: '55%', marginBottom: 10 }} />
        <div className="skeleton" style={{ height: 12, width: '85%' }} />
      </div>
    ))}
  </div>
);
