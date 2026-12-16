import { useInfiniteQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getAssignees } from '../api/hazards.api';

export function useAssigneesQuery(keyword: string) {
  const token = useAuthStore((s) => s.token);
  return useInfiniteQuery({
    queryKey: ['hazard-assignees', token, keyword],
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) =>
      getAssignees(pageParam, keyword, signal),
    getNextPageParam: (last) =>
      last.page * last.pageSize < last.total ? last.page + 1 : undefined,
    retry: false,
  });
}
