import { useQuery } from '@tanstack/react-query';
import { useAuthStore } from '../../../stores/auth.store';
import { getRoles, getUsers } from '../api/users.api';
import type { UsersParams } from '../types';

export function useUsersQuery(params: UsersParams) {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['users', token, params],
    queryFn: ({ signal }) => getUsers(params, signal),
    retry: false,
  });
}

export function useRolesQuery() {
  const token = useAuthStore((state) => state.token);
  return useQuery({
    queryKey: ['roles', token],
    queryFn: ({ signal }) => getRoles(signal),
    staleTime: Infinity,
    retry: false,
  });
}
