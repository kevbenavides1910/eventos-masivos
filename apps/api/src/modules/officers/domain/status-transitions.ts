import { OfficerStatus } from '@eventos-alfa/shared';
import { BadRequestException } from '@nestjs/common';

const ALLOWED: Record<string, OfficerStatus[]> = {
  [OfficerStatus.PENDING]: [
    OfficerStatus.UNDER_REVIEW,
    OfficerStatus.APPROVED,
    OfficerStatus.REJECTED,
  ],
  [OfficerStatus.UNDER_REVIEW]: [
    OfficerStatus.APPROVED,
    OfficerStatus.REJECTED,
    OfficerStatus.PENDING,
  ],
  [OfficerStatus.APPROVED]: [OfficerStatus.SUSPENDED, OfficerStatus.VETTED],
  [OfficerStatus.REJECTED]: [OfficerStatus.PENDING, OfficerStatus.UNDER_REVIEW],
  [OfficerStatus.SUSPENDED]: [OfficerStatus.APPROVED, OfficerStatus.VETTED],
  [OfficerStatus.VETTED]: [OfficerStatus.APPROVED, OfficerStatus.SUSPENDED],
};

export function assertOfficerStatusTransition(from: OfficerStatus, to: OfficerStatus) {
  if (from === to) {
    throw new BadRequestException({
      code: 'STATUS_UNCHANGED',
      message: 'El estado ya es el solicitado',
    });
  }
  const allowed = ALLOWED[from] ?? [];
  if (!allowed.includes(to)) {
    throw new BadRequestException({
      code: 'INVALID_STATUS_TRANSITION',
      message: `No se puede cambiar de ${from} a ${to}`,
    });
  }
}

export function canApplyToEvents(status: OfficerStatus): boolean {
  return status === OfficerStatus.APPROVED;
}
