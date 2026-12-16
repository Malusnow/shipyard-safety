import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getPermits } from '../api/permits.api';
import type { PermitParams } from '../types';

export function usePermitsQuery(params: PermitParams) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['permits', token, 'list', params],
    queryFn: ({ signal }) => getPermits(params, signal),
    retry: false,
  });
}
