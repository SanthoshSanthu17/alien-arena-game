// Things that can be closed with the phone's back button (a bottom sheet, a dialog). The most recently opened one closes first.
const closers: Array<() => void> = [];

export function registerBackClose(close: () => void): () => void {
  closers.push(close);
  return () => { const index = closers.lastIndexOf(close); if (index >= 0) closers.splice(index, 1); };
}

// Closes the top item. Returns true if something was closed.
export function runBackClose(): boolean {
  const close = closers.pop();
  if (!close) return false;
  close();
  return true;
}
