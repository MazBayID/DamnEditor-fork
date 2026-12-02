export function createRequestGuard() {
  let currentId = 0;

  return {
    begin() {
      currentId += 1;
      return currentId;
    },
    invalidate() {
      currentId += 1;
      return currentId;
    },
    isCurrent(id) {
      return id === currentId;
    }
  };
}
