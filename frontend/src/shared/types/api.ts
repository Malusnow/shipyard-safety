export interface ApiResponse<T> {
  code: 'OK';
  message: string;
  data: T;
}

export interface ApiErrorResponse {
  code: string;
  message: string;
  data: null;
}
