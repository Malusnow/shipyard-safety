import type { PermitHazard, PermitStatus } from '../permits/types';

export type Hazard = PermitHazard;

export interface HazardParams {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: Hazard['status'];
  severity?: Hazard['severity'];
  locationId?: number;
  permitId?: number;
  scope?: 'assigned';
}

export interface Assignee {
  id: number;
  realName: string;
  employeeNo: string;
}

export interface HazardDetail {
  hazard: Hazard;
  permitContext: {
    id: number;
    title: string;
    locationName: string;
    status: PermitStatus;
  };
  attempts: {
    rectification: {
      id: number;
      hazardId: number;
      rectifierId: number;
      rectifierName: string;
      rectifierEmployeeNo: string;
      content: string;
      createdAt: string;
    };
    reinspection: {
      id: number;
      rectificationId: number;
      inspectorId: number;
      inspectorName: string;
      inspectorEmployeeNo: string;
      result: 'PASSED' | 'FAILED';
      opinion: string;
      createdAt: string;
    } | null;
  }[];
}

export interface RectificationInput {
  content: string;
}

export interface ReinspectionInput {
  rectificationId: number;
  result: 'PASSED' | 'FAILED';
  opinion: string;
}
