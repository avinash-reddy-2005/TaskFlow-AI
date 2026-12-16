import { Cpu, AlertTriangle } from 'lucide-react';

export const AiModeBanner = ({ status }) => {
  if (!status) return null;

  if (status.isMock) {
    return (
      <div
        className="alert-warning"
        style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <AlertTriangle size={18} style={{ flexShrink: 0 }} />
          <div>
            <strong>Mock AI Mode Active:</strong> <code>GROQ_API_KEY</code> is not configured (or{' '}
            <code>AI_MODE=mock</code>). Responses below are deterministic samples using your real task data.
          </div>
        </div>
        <span className="badge badge-mock">{status.model}</span>
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: 12,
        flexWrap: 'wrap',
        padding: '10px 14px',
        borderRadius: 'var(--radius-md)',
        background: 'var(--color-success-soft)',
        color: '#065f46',
        border: '1px solid #a7f3d0',
        fontSize: '0.86rem',
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
        <Cpu size={18} style={{ flexShrink: 0 }} />
        <span>
          <strong>Groq Cloud AI Connected:</strong> Live structured generation powered by Groq.
        </span>
      </div>
      <span className="badge badge-groq">{status.model}</span>
    </div>
  );
};
