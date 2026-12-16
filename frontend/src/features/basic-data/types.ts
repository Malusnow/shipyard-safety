export interface BasicItem {
  id: number;
  name: string;
  description: string | null;
  status: 0 | 1;
  createdAt: string;
  updatedAt: string;
}

export interface BasicDataFilters {
  keyword?: string;
  status?: 0 | 1;
}

export interface BasicDataParams extends BasicDataFilters {
  page: number;
  pageSize: number;
}

export interface BasicDataResult {
  items: BasicItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface CreateBasicItemInput {
  name: string;
  description?: string | null;
}

export interface UpdateBasicItemInput {
  name?: string;
  description?: string | null;
  status?: 0 | 1;
}

export interface BasicOption {
  id: number;
  name: string;
}
