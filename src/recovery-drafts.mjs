export function recoveryDraftKey(projectName, path) {
  return "damn-editor:recovery:" + encodeURIComponent(projectName) + ":" + encodeURIComponent(path);
}

export function storeRecoveryDraft(storage, projectName, path, content, updatedAt = Date.now()) {
  try {
    storage.setItem(recoveryDraftKey(projectName, path), JSON.stringify({ projectName, path, content, updatedAt }));
    return true;
  } catch {
    return false;
  }
}

export function restoreRecoveryDraft(storage, projectName, path, diskContent) {
  const key = recoveryDraftKey(projectName, path);
  try {
    const raw = storage.getItem(key);
    if (!raw) return { content: diskContent, recovered: false };
    const draft = JSON.parse(raw);
    if (draft.projectName !== projectName || draft.path !== path || typeof draft.content !== "string") {
      storage.removeItem(key);
      return { content: diskContent, recovered: false };
    }
    if (draft.content === diskContent) {
      storage.removeItem(key);
      return { content: diskContent, recovered: false };
    }
    return { content: draft.content, recovered: true };
  } catch {
    return { content: diskContent, recovered: false };
  }
}

export function clearRecoveryDraft(storage, projectName, path, content) {
  const key = recoveryDraftKey(projectName, path);
  try {
    const raw = storage.getItem(key);
    if (!raw) return false;
    const draft = JSON.parse(raw);
    if (draft.projectName !== projectName || draft.path !== path || draft.content !== content) return false;
    storage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}
