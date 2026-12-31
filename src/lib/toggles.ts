/** What the user just ticked, by item, on top of what the server last said. */
export type Toggles = Record<string, { done: boolean; saved: boolean }>;

/**
 * Optimistic ticks. Each item has its own entry, so ticking one never touches
 * another. A failed save drops the entry, which brings back the server's value;
 * a saved one stays until `settle` sees data that includes it.
 */
export function createToggles(publish: (entries: Toggles) => void) {
  let entries: Toggles = {};
  const queue = new Map<string, Promise<void>>();

  const update = (next: Toggles) => {
    entries = next;
    publish(next);
  };
  const without = (drop: (key: string) => boolean) =>
    Object.fromEntries(Object.entries(entries).filter(([key]) => !drop(key)));

  return {
    /** Shows `done` right away, then saves. Rejects when the save fails. */
    async run(key: string, done: boolean, save: () => Promise<unknown>) {
      const entry = { done, saved: false };
      update({ ...entries, [key]: entry });

      // Ticks on the same item go out in order, so the last one wins on the server too.
      const previous = queue.get(key);
      const request = (async () => {
        await previous?.catch(() => {});
        await save();
      })();
      queue.set(key, request);

      try {
        await request;
        if (entries[key] === entry) update({ ...entries, [key]: { done, saved: true } });
      } catch (err) {
        if (entries[key] === entry) update(without((k) => k === key));
        throw err;
      } finally {
        if (queue.get(key) === request) queue.delete(key);
      }
    },

    /** Fresh server data: drops the saved entries it already contains. */
    settle(server: Record<string, boolean>) {
      const caughtUp = (key: string) => entries[key].saved && (server[key] ?? entries[key].done) === entries[key].done;
      if (Object.keys(entries).some(caughtUp)) update(without(caughtUp));
    },
  };
}
