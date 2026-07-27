import { OfficerStatus } from '@eventos-alfa/shared';
import { BadRequestException } from '@nestjs/common';
import { assertOfficerStatusTransition, canApplyToEvents } from './status-transitions';

describe('officer status transitions', () => {
  it('permite PENDING -> UNDER_REVIEW', () => {
    expect(() =>
      assertOfficerStatusTransition(OfficerStatus.PENDING, OfficerStatus.UNDER_REVIEW),
    ).not.toThrow();
  });

  it('permite PENDING -> APPROVED (aprobación directa del reclutador)', () => {
    expect(() =>
      assertOfficerStatusTransition(OfficerStatus.PENDING, OfficerStatus.APPROVED),
    ).not.toThrow();
  });

  it('permite APPROVED -> VETTED y VETTED -> APPROVED', () => {
    expect(() =>
      assertOfficerStatusTransition(OfficerStatus.APPROVED, OfficerStatus.VETTED),
    ).not.toThrow();
    expect(() =>
      assertOfficerStatusTransition(OfficerStatus.VETTED, OfficerStatus.APPROVED),
    ).not.toThrow();
  });

  it('canApplyToEvents solo APPROVED', () => {
    expect(canApplyToEvents(OfficerStatus.APPROVED)).toBe(true);
    expect(canApplyToEvents(OfficerStatus.VETTED)).toBe(false);
    expect(canApplyToEvents(OfficerStatus.PENDING)).toBe(false);
  });
});
