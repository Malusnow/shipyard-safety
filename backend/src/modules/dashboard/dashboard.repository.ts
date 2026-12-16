import { Injectable } from '@nestjs/common';
import type { RowDataPacket } from 'mysql2';
import { DatabaseService } from '../../database/database.service';
import type {
  WorkerCounts,
  ApproverCounts,
  SafetyCounts,
  AdminCounts,
} from './dashboard.types';

@Injectable()
export class DashboardRepository {
  constructor(private readonly database: DatabaseService) {}

  // 统计作业人员的本人申请与当前责任人的待整改任务。
  async workerPermits(
    userId: number,
  ): Promise<
    Pick<
      WorkerCounts,
      | 'myTotalPermits'
      | 'myPendingPermits'
      | 'myInProgressPermits'
      | 'myApprovedPermits'
      | 'myPendingHandlingPermits'
    >
  > {
    const [row] = await this.database.execute<
      (RowDataPacket &
        Pick<
          WorkerCounts,
          | 'myTotalPermits'
          | 'myPendingPermits'
          | 'myInProgressPermits'
          | 'myApprovedPermits'
          | 'myPendingHandlingPermits'
        >)[]
    >(
      `SELECT COUNT(*) AS myTotalPermits, COUNT(CASE WHEN status='PENDING' THEN 1 END) AS myPendingPermits, COUNT(CASE WHEN status='IN_PROGRESS' THEN 1 END) AS myInProgressPermits, COUNT(CASE WHEN status='APPROVED' THEN 1 END) AS myApprovedPermits, COUNT(CASE WHEN status IN ('RETURNED','WITHDRAWN') THEN 1 END) AS myPendingHandlingPermits FROM work_permits WHERE applicant_id=?`,
      [userId],
    );
    return {
      myTotalPermits: Number(row.myTotalPermits),
      myPendingPermits: Number(row.myPendingPermits),
      myInProgressPermits: Number(row.myInProgressPermits),
      myApprovedPermits: Number(row.myApprovedPermits),
      myPendingHandlingPermits: Number(row.myPendingHandlingPermits),
    };
  }

  async workerHazards(
    userId: number,
  ): Promise<Pick<WorkerCounts, 'myRectificationTasks'>> {
    const [row] = await this.database.execute<
      (RowDataPacket & Pick<WorkerCounts, 'myRectificationTasks'>)[]
    >(
      `SELECT COUNT(*) AS myRectificationTasks FROM hazards WHERE assignee_id=? AND status='PENDING_RECTIFICATION'`,
      [userId],
    );
    return {
      myRectificationTasks: Number(row.myRectificationTasks),
    };
  }

  // 统计审批员的全厂待审批申请与本人审批记录。
  async pendingPermits(): Promise<Pick<ApproverCounts, 'pendingPermits'>> {
    const [row] = await this.database.execute<
      (RowDataPacket & Pick<ApproverCounts, 'pendingPermits'>)[]
    >(
      `SELECT COUNT(*) AS pendingPermits FROM work_permits WHERE status='PENDING'`,
      [],
    );
    return {
      pendingPermits: Number(row.pendingPermits),
    };
  }

  async approvals(
    userId: number,
  ): Promise<Omit<ApproverCounts, 'pendingPermits'>> {
    const [row] = await this.database.execute<
      (RowDataPacket & Omit<ApproverCounts, 'pendingPermits'>)[]
    >(
      `SELECT COUNT(*) AS myApprovals, COUNT(CASE WHEN result='APPROVED' THEN 1 END) AS myApprovedApprovals, COUNT(CASE WHEN result='RETURNED' THEN 1 END) AS myReturnedApprovals FROM approval_records WHERE approver_id=?`,
      [userId],
    );
    return {
      myApprovals: Number(row.myApprovals),
      myApprovedApprovals: Number(row.myApprovedApprovals),
      myReturnedApprovals: Number(row.myReturnedApprovals),
    };
  }

  // 统计安全管理员的全厂作业状态与隐患待办。
  async safetyPermits(): Promise<
    Pick<SafetyCounts, 'inProgressPermits' | 'suspendedPermits'>
  > {
    const [row] = await this.database.execute<
      (RowDataPacket &
        Pick<SafetyCounts, 'inProgressPermits' | 'suspendedPermits'>)[]
    >(
      `SELECT COUNT(CASE WHEN status='IN_PROGRESS' THEN 1 END) AS inProgressPermits, COUNT(CASE WHEN status='SUSPENDED' THEN 1 END) AS suspendedPermits FROM work_permits`,
      [],
    );
    return {
      inProgressPermits: Number(row.inProgressPermits),
      suspendedPermits: Number(row.suspendedPermits),
    };
  }

  async safetyHazards(): Promise<
    Omit<SafetyCounts, 'inProgressPermits' | 'suspendedPermits'>
  > {
    const [row] = await this.database.execute<
      (RowDataPacket &
        Omit<SafetyCounts, 'inProgressPermits' | 'suspendedPermits'>)[]
    >(
      `SELECT COUNT(CASE WHEN status<>'CLOSED' THEN 1 END) AS openHazards, COUNT(CASE WHEN status='PENDING_REINSPECTION' THEN 1 END) AS pendingReinspections, COUNT(CASE WHEN status='UNASSIGNED' THEN 1 END) AS unassignedHazards FROM hazards`,
      [],
    );
    return {
      openHazards: Number(row.openHazards),
      pendingReinspections: Number(row.pendingReinspections),
      unassignedHazards: Number(row.unassignedHazards),
    };
  }

  // 统计系统管理员可见的全部用户及启停状态。
  async users(): Promise<AdminCounts> {
    const [row] = await this.database.execute<(RowDataPacket & AdminCounts)[]>(
      `SELECT COUNT(*) AS totalUsers, COUNT(CASE WHEN status=1 THEN 1 END) AS enabledUsers, COUNT(CASE WHEN status=0 THEN 1 END) AS disabledUsers FROM users`,
      [],
    );
    return {
      totalUsers: Number(row.totalUsers),
      enabledUsers: Number(row.enabledUsers),
      disabledUsers: Number(row.disabledUsers),
    };
  }
}
