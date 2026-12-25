import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-4 z-[95] flex items-center gap-2 bg-[#FFF9E6] text-[#0A0A0A] border-[2.5px] border-[#0A0A0A] shadow-[4px_4px_0px_#D61F26] px-3 py-2 font-mono text-[11px] font-bold"
    >
      <WifiOff className="w-3.5 h-3.5 text-[#D61F26] shrink-0" />
      <span>Koneksi Terputus · Mode Offline</span>
    </div>
  );
}
