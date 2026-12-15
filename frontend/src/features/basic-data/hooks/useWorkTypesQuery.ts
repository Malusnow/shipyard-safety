import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getWorkTypes } from '../api/basic-data.api';
import type { BasicDataParams } from '../types';

export function useWorkTypesQuery(params: BasicDataParams) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['work-types', token, params],
    queryFn: ({ signal }) => getWorkTypes(params, signal),
    retry: false,
  });
}
