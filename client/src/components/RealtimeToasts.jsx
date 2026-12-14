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
    <div className={`realtime-toast ${isDeleted ? 'is-deleted' : ''}`}>
      <span className="realtime-toast-emoji">{isDeleted ? '🗑️' : '🔔'}</span>
      <span className="realtime-toast-text">{describe(toast.event)}</span>
      <button
        type="button"
        className="realtime-toast-close"
        onClick={dismissToast}
        aria-label="Dismiss notification"
      >
        ✕
      </button>
    </div>
  );
}
