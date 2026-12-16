import { Modal } from './Modal';

export const ConfirmDialog = ({
  isOpen,
  onClose,
  onConfirm,
  title = 'Confirm action',
  message = 'Are you sure you want to proceed?',
  confirmLabel = 'Delete',
  loading = false,
  children,
}) => (
  <Modal isOpen={isOpen} onClose={onClose} title={title} maxWidth={440}>
    <p style={{ margin: '0 0 16px', color: 'var(--color-text-secondary)', fontSize: '0.93rem' }}>
      {message}
    </p>
    {children}
    <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10, marginTop: 20 }}>
      <button type="button" className="btn btn-secondary" onClick={onClose} disabled={loading}>
        Cancel
      </button>
      <button type="button" className="btn btn-danger" onClick={onConfirm} disabled={loading}>
        {loading ? 'Processing...' : confirmLabel}
      </button>
    </div>
  </Modal>
);
