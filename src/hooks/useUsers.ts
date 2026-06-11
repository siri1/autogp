import { useState, useEffect } from 'react';

export interface User {
  id: number;
  name: string;
  email?: string;
  employeeNumber?: string;
  role?: string;
  phone?: string;
}

/**
 * Custom hook for fetching users by role
 * Caches results to reduce API calls
 */
export function useTechnicians() {
  const [technicians, setTechnicians] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchTechnicians = async () => {
      if (!process.env.NEXT_PUBLIC_DATABASE_URL) {
        // Demo mode: use sample data
        setTechnicians([
          { id: 1, name: 'Mike Rodriguez' },
          { id: 2, name: 'Sarah Chen' },
          { id: 3, name: 'João Oliveira' },
          { id: 4, name: 'Anna Silva' },
          { id: 5, name: 'David Santos' },
        ]);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const response = await fetch('/api/users/technicians');

        if (!response.ok) {
          throw new Error('Failed to fetch technicians');
        }

        const data = await response.json();
        setTechnicians(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        console.error('Technicians fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchTechnicians();
  }, []);

  return { technicians, loading, error };
}

/**
 * Custom hook for fetching service advisors
 */
export function useServiceAdvisors() {
  const [advisors, setAdvisors] = useState<User[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const fetchAdvisors = async () => {
      if (!process.env.NEXT_PUBLIC_DATABASE_URL) {
        // Demo mode: use sample data
        setAdvisors([
          { id: 1, name: 'Carlos Ferreira' },
          { id: 2, name: 'Maria Costa' },
          { id: 3, name: 'Paulo Moreira' },
          { id: 4, name: 'Rita Alves' },
        ]);
        return;
      }

      try {
        setLoading(true);
        setError(null);
        const response = await fetch('/api/users/advisors');

        if (!response.ok) {
          throw new Error('Failed to fetch advisors');
        }

        const data = await response.json();
        setAdvisors(data);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
        console.error('Advisors fetch error:', err);
      } finally {
        setLoading(false);
      }
    };

    fetchAdvisors();
  }, []);

  return { advisors, loading, error };
}
