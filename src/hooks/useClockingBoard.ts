'use client';

import { useEffect, useState } from 'react';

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

interface BoardResponse {
  mechanics: MechanicBoardCard[];
  summary: {
    totalMechanics: number;
    working: number;
    idle: number;
    timestamp: string;
  };
}

export function useClockingBoard(refreshInterval: number = 5000) {
  const [board, setBoard] = useState<MechanicBoardCard[]>([]);
  const [summary, setSummary] = useState<BoardResponse['summary'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchBoard = async () => {
    try {
      const response = await fetch('/api/clocking/board');
      if (!response.ok) throw new Error(`API error: ${response.status}`);

      const data: BoardResponse = await response.json();
      setBoard(data.mechanics);
      setSummary(data.summary);
      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
      console.error('Failed to fetch clocking board:', message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    // Initial fetch
    fetchBoard();

    // Set up polling
    const interval = setInterval(fetchBoard, refreshInterval);

    return () => clearInterval(interval);
  }, [refreshInterval]);

  return { board, summary, loading, error, refetch: fetchBoard };
}
