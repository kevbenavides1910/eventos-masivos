import { OfficerStatus } from '@eventos-alfa/shared';

/** Email verification gate before applying to events (M1 contract). */
function canApplyToEvents(input: {
  emailVerifiedAt: Date | null;
  officerStatus: OfficerStatus | null;
}) {
  if (!input.emailVerifiedAt) {
    return { ok: false as const, code: 'EMAIL_UNVERIFIED' };
  }
  if (input.officerStatus !== OfficerStatus.APPROVED && input.officerStatus !== OfficerStatus.VETTED) {
    return { ok: false as const, code: 'OFFICER_NOT_APPROVED' };
  }
  return { ok: true as const };
}

describe('email verification gate', () => {
  it('blocks apply when email is not verified', () => {
    expect(
      canApplyToEvents({
        emailVerifiedAt: null,
        officerStatus: OfficerStatus.APPROVED,
      }),
    ).toEqual({ ok: false, code: 'EMAIL_UNVERIFIED' });
  });

  it('blocks apply when officer is not approved', () => {
    expect(
      canApplyToEvents({
        emailVerifiedAt: new Date(),
        officerStatus: OfficerStatus.UNDER_REVIEW,
      }),
    ).toEqual({ ok: false, code: 'OFFICER_NOT_APPROVED' });
  });

  it('allows apply when verified and approved', () => {
    expect(
      canApplyToEvents({
        emailVerifiedAt: new Date(),
        officerStatus: OfficerStatus.APPROVED,
      }),
    ).toEqual({ ok: true });
  });
});
