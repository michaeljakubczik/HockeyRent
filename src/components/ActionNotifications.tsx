import { CheckCircle2, XCircle, X } from 'lucide-react';

export function ActionNotifications({ success, error, onDismissSuccess, onDismissError }: {
  success: string | null;
  error: string | null;
  onDismissSuccess: () => void;
  onDismissError: () => void;
}) {
  return <div className="fixed z-[150] top-[calc(4.5rem+env(safe-area-inset-top))] right-4 left-4 sm:left-auto sm:w-96 max-h-[60vh] overflow-y-auto pointer-events-none space-y-2">
    {error && <div role="alert" className="pointer-events-auto p-4 bg-red-950/95 border border-red-800 rounded-2xl text-red-100 shadow-xl flex items-start gap-3">
      <XCircle className="w-5 h-5 shrink-0 text-red-400" />
      <p className="text-sm flex-1 min-w-0 break-words">{error}</p>
      <button type="button" onClick={onDismissError} aria-label="Fehlermeldung schließen" className="p-1 text-red-300 hover:text-white"><X className="w-4 h-4" /></button>
    </div>}
    {success && <div role="status" className="pointer-events-auto p-4 bg-emerald-950/95 border border-emerald-700 rounded-2xl text-emerald-100 shadow-xl flex items-start gap-3">
      <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-400" />
      <p className="text-sm flex-1 min-w-0 break-words">{success}</p>
      <button type="button" onClick={onDismissSuccess} aria-label="Statusmeldung schließen" className="p-1 text-emerald-300 hover:text-white"><X className="w-4 h-4" /></button>
    </div>}
  </div>;
}
