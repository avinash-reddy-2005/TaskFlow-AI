export const EmptyState = ({ icon: Icon, title, message, action }) => (
  <div className="empty-state">
    {Icon && (
      <div className="empty-state-icon">
        <Icon size={22} />
      </div>
    )}
    <h3>{title}</h3>
    {message && <p>{message}</p>}
    {action && <div style={{ marginTop: 8 }}>{action}</div>}
  </div>
);
