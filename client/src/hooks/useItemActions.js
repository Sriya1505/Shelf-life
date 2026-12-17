import { useCallback, useState } from 'react';
import { itemApi, errorMessage } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { claimerFromMessage } from '../utils/permissions';

/**
 * Shared item actions for the Shelves and Radar pages.
 *
 * Claim is optimistic: the tape goes on immediately, then the server decides.
 * On 409 we roll back, explain inline on the tile ("Priya claimed this first"),
 * toast, and reload so the real claimer's tape appears.
 *
 * @param {Function} setItems  state setter for the page's item array
 * @param {Function} reload    re-fetches the page's items
 */
export default function useItemActions(setItems, reload) {
  const { user } = useAuth();
  const toast = useToast();
  const [conflicts, setConflicts] = useState({}); // itemId -> inline message
  const [pressed, setPressed] = useState({}); // itemId -> true while the tape animation should play
  const [busy, setBusy] = useState({}); // itemId -> true while a request is in flight

  const replace = useCallback(
    (updated) => setItems((list) => list.map((it) => (it._id === updated._id ? updated : it))),
    [setItems]
  );

  const withBusy = useCallback(async (id, fn) => {
    setBusy((b) => ({ ...b, [id]: true }));
    try {
      return await fn();
    } finally {
      setBusy((b) => {
        const { [id]: _omit, ...rest } = b;
        return rest;
      });
    }
  }, []);

  const clearConflict = useCallback((id) => {
    setConflicts((c) => {
      const { [id]: _omit, ...rest } = c;
      return rest;
    });
  }, []);

  const claim = useCallback(
    async (item) => {
      const previous = item;
      clearConflict(item._id);
      // Optimistic: press the tape on now.
      replace({ ...item, claimedBy: { _id: user._id, name: user.name } });
      setPressed((p) => ({ ...p, [item._id]: true }));

      await withBusy(item._id, async () => {
        try {
          const updated = await itemApi.claim(item._id);
          replace(updated);
          toast.success(`You claimed ${item.name}`);
        } catch (err) {
          replace(previous); // roll back: tape comes off
          setPressed((p) => ({ ...p, [item._id]: false }));
          const msg = errorMessage(err, 'Could not claim this item');
          if (err.response?.status === 409) {
            const who = claimerFromMessage(msg);
            const inline = who ? `${who} claimed this first. Pick another item.` : msg;
            setConflicts((c) => ({ ...c, [item._id]: inline }));
            toast.error(who ? `${who} claimed ${item.name} first` : msg);
            reload();
          } else {
            toast.error(msg);
          }
        }
      });
    },
    [user, replace, withBusy, clearConflict, toast, reload]
  );

  const run = useCallback(
    (item, request, successMsg) =>
      withBusy(item._id, async () => {
        clearConflict(item._id);
        try {
          const updated = await request();
          if (updated) replace(updated);
          toast.success(successMsg);
          return true;
        } catch (err) {
          toast.error(errorMessage(err));
          reload();
          return false;
        }
      }),
    [withBusy, clearConflict, replace, toast, reload]
  );

  const release = (item) => run(item, () => itemApi.release(item._id), `Released ${item.name}`);

  const toggleShared = (item) =>
    run(
      item,
      () => itemApi.setShared(item._id, !item.isShared),
      item.isShared ? `${item.name} is yours again` : `${item.name} is free for anyone`
    );

  const setStatus = async (item, status) => {
    const ok = await run(item, () => itemApi.setStatus(item._id, status), `Marked ${item.name} as ${status.toLowerCase()}`);
    // Consumed items leave the active views.
    if (ok) setItems((list) => list.filter((it) => it._id !== item._id));
  };

  const remove = async (item) => {
    if (!window.confirm(`Delete ${item.name}? This can't be undone.`)) return;
    const ok = await run(item, () => itemApi.remove(item._id), `Deleted ${item.name}`);
    if (ok) setItems((list) => list.filter((it) => it._id !== item._id));
  };

  return { claim, release, toggleShared, setStatus, remove, conflicts, pressed, busy };
}
