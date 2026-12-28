import { createContext, useContext, useEffect, useState, useCallback } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext.jsx';

const SocketContext = createContext(null);

const RESOURCES = ['property', 'lead', 'lease', 'transaction'];
const ACTIONS = ['created', 'updated', 'deleted'];

export function SocketProvider({ children }) {
  const { isAuthenticated, user } = useAuth();
  const [connected, setConnected] = useState(false);
  const [events, setEvents] = useState([]);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    if (!isAuthenticated) {
      setConnected(false);
      return undefined;
    }

    const socket = io('/', { withCredentials: true });

    socket.on('connect', () => setConnected(true));
    socket.on('disconnect', () => setConnected(false));

    const handleEvent = (event) => (payload) => {
      const entry = { event, payload, ts: Date.now() };
      setEvents((prev) => [entry, ...prev].slice(0, 25));
      setToast(entry);
    };

    // Subscribe to every {resource}.{action} combination.
    RESOURCES.forEach((r) =>
      ACTIONS.forEach((a) => socket.on(`${r}.${a}`, handleEvent(`${r}.${a}`)))
    );

    return () => {
      socket.disconnect();
    };
  }, [isAuthenticated, user?.role]);

  useEffect(() => {
    if (!toast) return undefined;
    const timer = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(timer);
  }, [toast]);

  const dismissToast = useCallback(() => setToast(null), []);

  return (
    <SocketContext.Provider value={{ connected, events, toast, dismissToast }}>
      {children}
    </SocketContext.Provider>
  );
}

export function useSocket() {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error('useSocket must be used within SocketProvider');
  return ctx;
}
