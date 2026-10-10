import { type Clock, systemClock } from '@trionnext/shared';

export const CLOCK = Symbol('CLOCK');
export const clockProvider = { provide: CLOCK, useValue: systemClock satisfies Clock };
