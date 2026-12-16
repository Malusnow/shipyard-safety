import type { permitStatuses } from './dto/permits.dto';

export interface Permit {
  id: number;
  applicantId: number;
  applicantName: string;
  workTypeId: number;
  workTypeName: string;
  locationId: number;
  locationName: string;
  title: string;
  description: string;
  safetyMeasures: string;
  plannedStartAt: string;
  plannedEndAt: string;
  actualStartAt: string | null;
  actualEndAt: string | null;
  status: (typeof permitStatuses)[number];
  createdAt: string;
  submittedAt: string;
  updatedAt: string;
  lastControlBy: number | null;
  lastControlByName: string | null;
  lastControlByEmployeeNo: string | null;
  lastControlAt: string | null;
  lastControlReason: string | null;
  expired: boolean;
}

export interface Approval {
  id: number;
  permitId: number;
  approverId: number;
  approverName: string;
  result: 'APPROVED' | 'RETURNED';
  opinion: string;
  createdAt: string;
}
