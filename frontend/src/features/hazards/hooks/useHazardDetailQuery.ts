import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getHazard } from '../api/hazards.api';

export function useHazardDetailQuery(id: number) {
  const token = useAuthStore((s) => s.token);
  return useQuery({
    queryKey: ['hazards', token, 'detail', id],
    queryFn: ({ signal }) => getHazard(id, signal),
    retry: false,
    enabled: Number.isInteger(id) && id > 0 && id <= 2147483647,
  });
}
