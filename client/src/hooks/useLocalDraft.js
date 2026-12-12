import { useCallback, useEffect, useRef, useState } from 'react';

// localStorage key name for the property-wizard draft (not a secret).
const DRAFT_STORAGE_NAME = 'property-wizard-draft';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000; // keep drafts for 7 days

function readDraft() {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_NAME);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    if (!parsed.updatedAt || Date.now() - parsed.updatedAt > MAX_AGE_MS) {
      localStorage.removeItem(DRAFT_STORAGE_NAME);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function writeDraft(payload) {
  try {
    localStorage.setItem(DRAFT_STORAGE_NAME, JSON.stringify(payload));
  } catch {
    // storage full / unavailable — fail silently, draft just won't persist
  }
}

function clearDraft() {
  try {
    localStorage.removeItem(DRAFT_STORAGE_NAME);
  } catch {
    // ignore
  }
}

/**
 * useLocalDraft — persists wizard state to localStorage so users can
 * recover partially completed forms after reloads or connection drops.
 *
 * Returns { draft, save, clear, hasDraft }.
 */
export default function useLocalDraft() {
  const [draft, setDraft] = useState(readDraft);
  const draftRef = useRef(draft);

  useEffect(() => {
    draftRef.current = draft;
  }, [draft]);

  const save = useCallback((data, step) => {
    const payload = { data, step, updatedAt: Date.now() };
    setDraft(payload);
    writeDraft(payload);
  }, []);

  const clear = useCallback(() => {
    setDraft(null);
    clearDraft();
  }, []);

  return {
    draft,
    save,
    clear,
    hasDraft: !!draft
  };
}
