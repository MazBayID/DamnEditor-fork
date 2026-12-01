export function createSaveController({
  write,
  getContent,
  onStatus,
  onRecovery,
  debounceMs = 400,
  retryBaseMs = 1000,
  retryMaxMs = 30000
}) {
  if (typeof write !== "function" || typeof getContent !== "function") {
    throw new TypeError("write and getContent callbacks are required");
  }

  let revision = 0;
  let savedRevision = 0;
  let saving = false;
  let disposed = false;
  let timer = null;
  let retryAttempt = 0;
  let activeFlush = null;

  function schedule(delay) {
    if (disposed) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      void flush();
    }, delay);
  }

  async function flush() {
    if (disposed || savedRevision === revision) return;
    if (saving) return activeFlush;

    const targetRevision = revision;
    const content = getContent();
    saving = true;
    onStatus?.("saving", "Saving");

    const operation = (async () => {
    try {
      await write(content, targetRevision);
      savedRevision = Math.max(savedRevision, targetRevision);
      retryAttempt = 0;

      if (savedRevision === revision) {
        onRecovery?.(null);
        onStatus?.("saved", "Saved");
      } else {
        onStatus?.("saving", "Saving");
        schedule(0);
      }
    } catch (_) {
      onRecovery?.(getContent());
      retryAttempt += 1;
      const delay = revision !== targetRevision
        ? 0
        : Math.min(retryMaxMs, retryBaseMs * (2 ** Math.min(retryAttempt - 1, 10)));
      onStatus?.("error", revision !== targetRevision
        ? "Save failed · saving latest"
        : "Save failed · retrying");
      schedule(delay);
    } finally {
      saving = false;
      activeFlush = null;
    }
    })();
    activeFlush = operation;
    return operation;
  }

  function markDirty() {
    if (disposed) return;
    revision += 1;
    onRecovery?.(getContent());
    onStatus?.("saving", "Unsaved changes");
    schedule(debounceMs);
  }

  async function flushNow() {
    clearTimeout(timer);
    timer = null;
    if (activeFlush) await activeFlush;
    if (disposed || savedRevision === revision) return;
    return flush();
  }

  function dispose() {
    disposed = true;
    clearTimeout(timer);
    timer = null;
  }

  function getSnapshot() {
    return { revision, savedRevision, saving, retryAttempt };
  }

  return { markDirty, flushNow, dispose, getSnapshot };
}
