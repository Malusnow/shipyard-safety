import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getPermit } from '../api/permits.api';

export function usePermitDetailQuery(id: number) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['permits', token, 'detail', id],
    queryFn: ({ signal }) => getPermit(id, signal),
    retry: false,
    enabled: Number.isInteger(id) && id > 0 && id <= 2147483647,
  });
}
