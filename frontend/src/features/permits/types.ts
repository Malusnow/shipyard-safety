export type PermitStatus =
  | 'PENDING'
  | 'RETURNED'
  | 'APPROVED'
  | 'IN_PROGRESS'
  | 'SUSPENDED'
  | 'COMPLETED'
  | 'WITHDRAWN'
  | 'CANCELLED'
  | 'TERMINATED';

export interface PermitInput {
  workTypeId: number;
  locationId: number;
  title: string;
  description: string;
  safetyMeasures: string;
  plannedStartAt: string;
  plannedEndAt: string;
}

export type EditablePermitInput = Partial<
  Omit<PermitInput, 'workTypeId' | 'locationId'>
>;

export interface Permit extends PermitInput {
  id: number;
  applicantId: number;
  applicantName: string;
  workTypeName: string;
  locationName: string;
  status: PermitStatus;
  expired: boolean;
  createdAt: string;
  submittedAt: string;
  updatedAt: string;
  actualStartAt: string | null;
  actualEndAt: string | null;
  lastControlBy: number | null;
  lastControlByName: string | null;
  lastControlByEmployeeNo: string | null;
  lastControlAt: string | null;
  lastControlReason: string | null;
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

export interface ApprovalRecord extends Approval {
  permitTitle: string;
}

export interface ApprovalHazard {
  title: string;
  description: string;
  severity: 'GENERAL' | 'MAJOR';
}

export interface PermitHazard extends ApprovalHazard {
  id: number;
  permitId: number;
  permitTitle: string;
  locationId: number;
  locationName: string;
  reporterId: number;
  reporterName: string;
  reporterEmployeeNo: string;
  assigneeId: number | null;
  assigneeName: string | null;
  assigneeEmployeeNo: string | null;
  assignedByName: string | null;
  assignedByEmployeeNo: string | null;
  assignedBy: number | null;
  source: 'APPROVAL' | 'WORK_PATROL';
  status:
    'UNASSIGNED' | 'PENDING_RECTIFICATION' | 'PENDING_REINSPECTION' | 'CLOSED';
  createdAt: string;
  assignedAt: string | null;
  closedAt: string | null;
  updatedAt: string;
}

export interface PermitDetail {
  permit: Permit;
  approvals: Approval[];
  hazards: PermitHazard[];
}

export interface PermitParams {
  page: number;
  pageSize: number;
  keyword?: string;
  status?: PermitStatus;
  workTypeId?: number;
  locationId?: number;
}

export interface ApprovalParams {
  page: number;
  pageSize: number;
  result?: Approval['result'];
}

export interface ApprovalInput {
  result: Approval['result'];
  opinion: string;
  hazards?: ApprovalHazard[];
}

export interface PageResult<T> {
  items: T[];
  total: number;
  page: number;
  pageSize: number;
}

export type PermitExecutionOperation =
  | { type: 'start' }
  | { type: 'complete'; siteCleared: true }
  | { type: 'suspend' | 'resume' | 'terminate'; reason: string };

export interface PermitPatrolInput extends ApprovalHazard {
  permitId: number;
  suspendPermit?: boolean;
  reason?: string;
}
