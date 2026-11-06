/**
 * Runs `exportStep`, then `deleteStep` once the export has started. When the export throws,
 * nothing is deleted and the error is passed on, so the caller can say the export failed.
 */
export function exportThenDelete(exportStep: () => void, deleteStep: () => void): void {
  exportStep();
  deleteStep();
}
