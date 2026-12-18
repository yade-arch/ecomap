// AI check of report photos as soon as they are taken: upload, then ask the server (which asks Gemini).
// Everything is keyed by the photo's uri, so a late answer for a replaced or removed photo can never
// land on another one.
import { useCallback, useRef, useState } from 'react';

import { checkPhoto } from './api';
import { ApiError } from './errors';
import { type PickedPhoto, uploadPhoto } from './photo';

export type CheckState =
  | { status: 'idle' }
  | { status: 'checking' }
  /** review = passed, but a moderator looks too */
  | { status: 'approved'; review: boolean }
  | { status: 'flagged'; reason: 'not_pollution' | 'unclear' }
  /** not checked: the report can still be sent, the server checks again then */
  | { status: 'error'; reason: 'failed' | 'rate_limited' };

const IDLE: CheckState = { status: 'idle' };
/** so a dead connection never leaves "checking" (and the send button) stuck */
const UPLOAD_TIMEOUT_MS = 30_000;

function withTimeout<T>(work: Promise<T>, ms: number): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new ApiError('network_error')), ms);
  });
  return Promise.race([work, late]).finally(() => clearTimeout(timer));
}

export function usePhotoChecks(userId: string | null) {
  const [checks, setChecks] = useState<Record<string, CheckState>>({});
  // one upload per photo, shared by the check and by "send"
  const uploads = useRef(new Map<string, Promise<string>>());
  const running = useRef(new Set<string>());

  const upload = useCallback(
    (photo: PickedPhoto): Promise<string> => {
      if (!userId) return Promise.reject(new ApiError('not_authenticated'));
      const known = uploads.current.get(photo.uri);
      if (known) return known;
      const work = withTimeout(uploadPhoto(photo, 'report-photos', userId), UPLOAD_TIMEOUT_MS);
      uploads.current.set(photo.uri, work);
      // a failed upload is tried again next time
      work.catch(() => {
        if (uploads.current.get(photo.uri) === work) uploads.current.delete(photo.uri);
      });
      return work;
    },
    [userId],
  );

  /** Starts (or retries) the check of one photo. Never throws. */
  const check = useCallback(
    async (photo: PickedPhoto) => {
      if (!userId || running.current.has(photo.uri)) return;
      running.current.add(photo.uri);
      setChecks((prev) => ({ ...prev, [photo.uri]: { status: 'checking' } }));
      let state: CheckState;
      try {
        const { status } = await checkPhoto(await upload(photo));
        if (status === 'accept' || status === 'review') state = { status: 'approved', review: status === 'review' };
        else if (status === 'not_pollution' || status === 'unclear') state = { status: 'flagged', reason: status };
        else state = { status: 'error', reason: status === 'rate_limited' ? 'rate_limited' : 'failed' };
      } catch (e) {
        console.warn('photo check failed', e instanceof Error ? e.message : e);
        state = { status: 'error', reason: 'failed' };
      }
      running.current.delete(photo.uri);
      // removed or replaced meanwhile: drop the answer
      setChecks((prev) => (photo.uri in prev ? { ...prev, [photo.uri]: state } : prev));
    },
    [userId, upload],
  );

  const stateOf = useCallback((photo: PickedPhoto | null | undefined): CheckState => (photo ? (checks[photo.uri] ?? IDLE) : IDLE), [checks]);

  /** The server deleted this upload: the next send uploads the file again. */
  const forgetUpload = useCallback((photo: PickedPhoto) => {
    uploads.current.delete(photo.uri);
  }, []);

  /** The photo was removed or replaced. */
  const forget = useCallback((photo: PickedPhoto | null | undefined) => {
    if (!photo) return;
    uploads.current.delete(photo.uri);
    setChecks((prev) => {
      const next = { ...prev };
      delete next[photo.uri];
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    uploads.current.clear();
    setChecks({});
  }, []);

  return { check, stateOf, upload, forget, forgetUpload, reset };
}
