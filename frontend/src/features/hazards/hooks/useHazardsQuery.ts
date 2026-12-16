import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getHazards } from '../api/hazards.api';
import type { HazardParams } from '../types';

export function useHazardsQuery(params: HazardParams) {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ['hazards', token, 'list', params],
    queryFn: ({ signal }) => getHazards(params, signal),
    retry: false,
  });
}
