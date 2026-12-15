import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getWorkLocations } from '../api/basic-data.api';
import type { BasicDataParams } from '../types';

export function useWorkLocationsQuery(params: BasicDataParams) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['work-locations', token, params],
    queryFn: ({ signal }) => getWorkLocations(params, signal),
    retry: false,
  });
}
