import { CheckInMethod } from '@eventos-alfa/shared';

export type CheckInInput = {
  eventId: string;
  applicationId: string;
  method?: CheckInMethod;
};

export interface ICheckInStrategy {
  create(input: CheckInInput): Promise<{ id: string; method: string }>;
}

export const CHECK_IN_STRATEGY = Symbol('CHECK_IN_STRATEGY');
