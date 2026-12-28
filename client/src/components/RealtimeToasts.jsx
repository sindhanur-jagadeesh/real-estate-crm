import { useSocket } from '../context/SocketContext.jsx';

const ACTION_LABELS = {
  created: 'added',
  updated: 'updated',
  deleted: 'deleted'
};

const RESOURCE_LABELS = {
  property: 'Property',
  lead: 'Lead',
  lease: 'Lease',
  transaction: 'Transaction'
};

function describe(event) {
  const [resource, action] = event.split('.');
  const r = RESOURCE_LABELS[resource] || resource;
  const a = ACTION_LABELS[action] || action;
  return `${r} ${a}`;
}

/**
 * RealtimeToasts — shows a brief notification whenever a realtime
 * change event arrives over Socket.IO (new property, updated lead, etc.).
 */
export default function RealtimeToasts() {
  const { toast, dismissToast } = useSocket();

  if (!toast) return null;

  const isDeleted = toast.event.endsWith('.deleted');

  return (
    <div
      className={`fixed right-5 top-20 z-50 flex items-center gap-2.5 rounded-xl border bg-slate-900 px-4 py-2.5 text-sm shadow-2xl ${
        isDeleted ? 'border-rose-500/50' : 'border-sky-400/50'
      }`}
      role="status"
      aria-live="polite"
    >
      <span className="text-base">{isDeleted ? '🗑️' : '🔔'}</span>
      <span className="font-semibold text-slate-100">{describe(toast.event)}</span>
      <button
        type="button"
        className="ml-1 rounded p-0.5 text-slate-400 transition hover:text-slate-100"
        onClick={dismissToast}
        aria-label="Dismiss notification"
      >
        ✕
      </button>
    </div>
  );
}
