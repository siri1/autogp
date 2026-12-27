'use client';

import { useEffect, useState } from 'react';
import { Clock, CheckCircle2 } from 'lucide-react';
import AvatarInitials from './AvatarInitials';

interface MechanicBoardCard {
  mechanicId: number;
  name: string;
  photoUrl: string | null;
  employeeNumber: string | null;
  status: 'WORKING' | 'IDLE';
  jobNumber?: string;
  vehiclePlate?: string;
  vehicleMake?: string;
  vehicleModel?: string;
  elapsedSeconds?: number;
  idleSeconds?: number;
  lastClockOutTime?: string;
}

interface MechanicCardProps {
  card: MechanicBoardCard;
  onClockOut?: (mechanicId: number) => void;
  isLoading?: boolean;
}

function formatTime(seconds: number | undefined): string {
  if (seconds === undefined) return '--:--:--';
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const secs = seconds % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export default function MechanicCard({
  card,
  onClockOut,
  isLoading = false
}: MechanicCardProps) {
  const [elapsedDisplay, setElapsedDisplay] = useState(card.elapsedSeconds || 0);
  const [idleDisplay, setIdleDisplay] = useState(card.idleSeconds || 0);

  // Live timer: increment every second
  useEffect(() => {
    if (card.status === 'WORKING') {
      const interval = setInterval(() => {
        setElapsedDisplay((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    } else if (card.status === 'IDLE') {
      const interval = setInterval(() => {
        setIdleDisplay((prev) => prev + 1);
      }, 1000);
      return () => clearInterval(interval);
    }
  }, [card.status]);

  // Reset display when card updates
  useEffect(() => {
    setElapsedDisplay(card.elapsedSeconds || 0);
    setIdleDisplay(card.idleSeconds || 0);
  }, [card.elapsedSeconds, card.idleSeconds]);

  return (
    <div className="bg-white dark:bg-slate-900 rounded-lg shadow-md p-6 hover:shadow-lg transition-shadow">
      {/* Header: Photo + Name + Status */}
      <div className="flex items-start gap-4 mb-4">
        <AvatarInitials
          name={card.name}
          photoUrl={card.photoUrl}
          userId={card.mechanicId}
          size="md"
        />
        <div className="flex-1">
          <h3 className="font-semibold text-lg dark:text-white">{card.name}</h3>
          {card.employeeNumber && (
            <p className="text-sm text-gray-600 dark:text-gray-400">
              Employee #{card.employeeNumber}
            </p>
          )}
          <div className="mt-2 flex items-center gap-2">
            {card.status === 'WORKING' ? (
              <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                <div className="w-2 h-2 rounded-full bg-emerald-600 dark:bg-emerald-400 animate-pulse" />
                <span className="text-sm font-medium">Working</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-gray-600 dark:text-gray-400">
                <div className="w-2 h-2 rounded-full bg-gray-400" />
                <span className="text-sm font-medium">Idle</span>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Content based on status */}
      {card.status === 'WORKING' ? (
        <div className="space-y-3">
          {/* Job Info */}
          <div className="bg-blue-50 dark:bg-blue-950/20 rounded p-3">
            <p className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide">
              Current Job
            </p>
            <p className="font-semibold text-blue-900 dark:text-blue-300">
              {card.jobNumber || 'Job'}
            </p>
          </div>

          {/* Vehicle Info */}
          <div className="border-l-4 border-blue-500 pl-3">
            <p className="text-sm text-gray-600 dark:text-gray-400">Vehicle</p>
            <p className="font-medium dark:text-white">
              {card.vehiclePlate || '--'}
            </p>
            {(card.vehicleMake || card.vehicleModel) && (
              <p className="text-xs text-gray-600 dark:text-gray-400">
                {[card.vehicleMake, card.vehicleModel].filter(Boolean).join(' ')}
              </p>
            )}
          </div>

          {/* Elapsed Time */}
          <div className="flex items-center gap-2 text-lg font-mono font-bold text-emerald-600 dark:text-emerald-400">
            <Clock className="w-5 h-5" />
            {formatTime(elapsedDisplay)}
          </div>

          {/* Clock-out Button */}
          {onClockOut && (
            <button
              onClick={() => onClockOut(card.mechanicId)}
              disabled={isLoading}
              className="w-full mt-4 px-4 py-2 bg-red-500 hover:bg-red-600 disabled:bg-gray-400 text-white rounded font-medium transition-colors"
            >
              {isLoading ? 'Clocking out...' : 'Clock Out'}
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-3">
          {/* Idle Time */}
          <div className="bg-gray-50 dark:bg-gray-800/50 rounded p-3">
            <p className="text-xs text-gray-600 dark:text-gray-400 uppercase tracking-wide">
              Idle Time
            </p>
            <p className="font-mono text-lg font-bold dark:text-white">
              {formatTime(idleDisplay)}
            </p>
          </div>

          {/* Last Clock-out */}
          {card.lastClockOutTime && (
            <div className="text-xs text-gray-600 dark:text-gray-400">
              <p>Last clock-out</p>
              <p className="font-medium dark:text-gray-300">
                {new Date(card.lastClockOutTime).toLocaleTimeString()}
              </p>
            </div>
          )}

          {/* Status Badge */}
          <div className="flex items-center gap-2 text-sm text-gray-600 dark:text-gray-400">
            <CheckCircle2 className="w-4 h-4" />
            Ready for next job
          </div>
        </div>
      )}
    </div>
  );
}
