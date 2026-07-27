import { ApplicationStatus } from '@eventos-alfa/shared';
import {
  assertCanApply,
  decideApplicationStatus,
  decidePromotionStatus,
} from './cupos';
import { OfficerStatus } from '@eventos-alfa/shared';

describe('decideApplicationStatus (cupos)', () => {
  it('confirma automáticamente cuando hay cupo y autoApprove', () => {
    expect(
      decideApplicationStatus({
        confirmedCount: 2,
        requiredOfficers: 5,
        autoApprove: true,
        nextWaitlistPosition: 1,
      }),
    ).toEqual({ status: ApplicationStatus.CONFIRMED, waitlistPosition: null });
  });

  it('deja PENDING cuando hay cupo sin autoApprove', () => {
    expect(
      decideApplicationStatus({
        confirmedCount: 0,
        requiredOfficers: 3,
        autoApprove: false,
        nextWaitlistPosition: 1,
      }),
    ).toEqual({ status: ApplicationStatus.PENDING, waitlistPosition: null });
  });

  it('pone WAITLISTED cuando no hay cupos', () => {
    expect(
      decideApplicationStatus({
        confirmedCount: 5,
        requiredOfficers: 5,
        autoApprove: true,
        nextWaitlistPosition: 3,
      }),
    ).toEqual({ status: ApplicationStatus.WAITLISTED, waitlistPosition: 3 });
  });
});

describe('decidePromotionStatus', () => {
  it('promueve a CONFIRMED o PENDING según autoApprove', () => {
    expect(decidePromotionStatus(true)).toBe(ApplicationStatus.CONFIRMED);
    expect(decidePromotionStatus(false)).toBe(ApplicationStatus.PENDING);
  });
});

describe('assertCanApply', () => {
  it('bloquea VETTED', () => {
    const result = assertCanApply({
      officerStatus: OfficerStatus.VETTED,
      emailVerified: true,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('OFFICER_VETTED');
  });

  it('requiere email verificado', () => {
    const result = assertCanApply({
      officerStatus: OfficerStatus.APPROVED,
      emailVerified: false,
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.code).toBe('EMAIL_NOT_VERIFIED');
  });

  it('permite aprobado con email verificado', () => {
    expect(
      assertCanApply({
        officerStatus: OfficerStatus.APPROVED,
        emailVerified: true,
      }).ok,
    ).toBe(true);
  });
});
