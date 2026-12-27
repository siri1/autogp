'use client';

import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { RefreshCw, AlertCircle } from 'lucide-react';
import MechanicCard from './MechanicCard';
import { useClockingBoard } from '@/hooks/useClockingBoard';

interface MechanicBoardProps {
  refreshInterval?: number;
}

export default function MechanicBoard({
  refreshInterval = 5000
}: MechanicBoardProps) {
  const { board, summary, loading, error, refetch } = useClockingBoard(refreshInterval);
  const [isClockingOut, setIsClockingOut] = useState(false);

  const handleClockOut = async (mechanicId: number) => {
    setIsClockingOut(true);
    try {
      const response = await fetch('/api/clocking/clock-out', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mechanicId })
      });

      if (!response.ok) {
        const error = await response.json();
        toast.error(error.error || 'Clock-out failed');
        return;
      }

      const result = await response.json();
      if (result.success) {
        const minutes = result.totalMinutes || 0;
        const hours = Math.floor(minutes / 60);
        const mins = minutes % 60;
        toast.success(
          `Clocked out - ${hours > 0 ? `${hours}h ${mins}m` : `${mins}m`}`
        );
        refetch();
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      toast.error(`Error: ${message}`);
    } finally {
      setIsClockingOut(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-64 bg-gray-200 dark:bg-gray-700 rounded-lg animate-pulse"
            />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Summary Cards */}
      {summary && (
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-950/30 dark:to-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
            <p className="text-sm text-blue-600 dark:text-blue-400 font-medium">
              Total Mechanics
            </p>
            <p className="text-3xl font-bold text-blue-900 dark:text-blue-300">
              {summary.totalMechanics}
            </p>
          </div>

          <div className="bg-gradient-to-br from-emerald-50 to-emerald-100 dark:from-emerald-950/30 dark:to-emerald-900/20 rounded-lg p-4 border border-emerald-200 dark:border-emerald-800">
            <p className="text-sm text-emerald-600 dark:text-emerald-400 font-medium">
              Working
            </p>
            <p className="text-3xl font-bold text-emerald-900 dark:text-emerald-300">
              {summary.working}
            </p>
          </div>

          <div className="bg-gradient-to-br from-amber-50 to-amber-100 dark:from-amber-950/30 dark:to-amber-900/20 rounded-lg p-4 border border-amber-200 dark:border-amber-800">
            <p className="text-sm text-amber-600 dark:text-amber-400 font-medium">
              Idle
            </p>
            <p className="text-3xl font-bold text-amber-900 dark:text-amber-300">
              {summary.idle}
            </p>
          </div>

          <div className="flex items-center justify-between bg-gray-50 dark:bg-gray-900/50 rounded-lg p-4 border border-gray-200 dark:border-gray-700">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-400 font-medium">
                Last Updated
              </p>
              <p className="text-sm font-mono dark:text-gray-300">
                {new Date(summary.timestamp).toLocaleTimeString()}
              </p>
            </div>
            <button
              onClick={refetch}
              className="p-2 hover:bg-gray-200 dark:hover:bg-gray-700 rounded-lg transition-colors"
              title="Refresh"
            >
              <RefreshCw className="w-5 h-5 text-gray-600 dark:text-gray-400" />
            </button>
          </div>
        </div>
      )}

      {/* Error State */}
      {error && (
        <div className="bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded-lg p-4 flex items-start gap-3">
          <AlertCircle className="w-5 h-5 text-red-600 dark:text-red-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="font-medium text-red-900 dark:text-red-300">Error</p>
            <p className="text-sm text-red-800 dark:text-red-200 mt-1">{error}</p>
            <button
              onClick={refetch}
              className="mt-3 px-3 py-1 bg-red-600 hover:bg-red-700 text-white text-sm rounded font-medium transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      )}

      {/* Mechanics Grid */}
      {board.length > 0 ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {board.map((card) => (
            <MechanicCard
              key={card.mechanicId}
              card={card}
              onClockOut={handleClockOut}
              isLoading={isClockingOut}
            />
          ))}
        </div>
      ) : (
        <div className="text-center py-12">
          <p className="text-gray-600 dark:text-gray-400">
            No mechanics available
          </p>
        </div>
      )}
    </div>
  );
}
