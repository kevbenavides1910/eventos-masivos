import { ApplicationStatus, OfficerStatus } from '@eventos-alfa/shared';

export type ApplyDecision =
  | { status: typeof ApplicationStatus.CONFIRMED; waitlistPosition: null }
  | { status: typeof ApplicationStatus.PENDING; waitlistPosition: null }
  | { status: typeof ApplicationStatus.WAITLISTED; waitlistPosition: number };

/**
 * Pure cupos logic for apply-to-event (unit-testable).
 */
export function decideApplicationStatus(params: {
  confirmedCount: number;
  requiredOfficers: number;
  autoApprove: boolean;
  nextWaitlistPosition: number;
}): ApplyDecision {
  const hasSlots = params.confirmedCount < params.requiredOfficers;
  if (!hasSlots) {
    return {
      status: ApplicationStatus.WAITLISTED,
      waitlistPosition: params.nextWaitlistPosition,
    };
  }
  if (params.autoApprove) {
    return { status: ApplicationStatus.CONFIRMED, waitlistPosition: null };
  }
  return { status: ApplicationStatus.PENDING, waitlistPosition: null };
}

export function decidePromotionStatus(autoApprove: boolean): ApplicationStatus {
  return autoApprove ? ApplicationStatus.CONFIRMED : ApplicationStatus.PENDING;
}

export function assertCanApply(params: {
  officerStatus: OfficerStatus;
  emailVerified: boolean;
}) {
  if (params.officerStatus === OfficerStatus.VETTED) {
    return { ok: false as const, code: 'OFFICER_VETTED', message: 'Oficial vetado no puede postularse' };
  }
  if (params.officerStatus !== OfficerStatus.APPROVED) {
    return {
      ok: false as const,
      code: 'OFFICER_NOT_APPROVED',
      message: 'Solo oficiales aprobados pueden postularse',
    };
  }
  if (!params.emailVerified) {
    return {
      ok: false as const,
      code: 'EMAIL_NOT_VERIFIED',
      message: 'Debes verificar tu correo antes de postularte',
    };
  }
  return { ok: true as const };
}
