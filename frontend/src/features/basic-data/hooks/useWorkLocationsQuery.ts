import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getWorkLocations, getWorkLocationOptions } from '../api/basic-data.api';
import type { BasicDataParams } from '../types';

export function useWorkLocationsQuery(params: BasicDataParams) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['work-locations', token, params],
    queryFn: ({ signal }) => getWorkLocations(params, signal),
    retry: false,
  });
}

export function useWorkLocationOptionsQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['work-locations', token, 'options'],
    queryFn: ({ signal }) => getWorkLocationOptions(signal),
    retry: false,
  });
}
