import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getMyApprovals } from '../api/permits.api';
import type { ApprovalParams } from '../types';

export function useMyApprovalsQuery(params: ApprovalParams) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['approvals', token, params],
    queryFn: ({ signal }) => getMyApprovals(params, signal),
    retry: false,
  });
}
