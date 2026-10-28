import { describe, expect, it } from 'vitest';

import { type ListingSummary } from './types';
import {
  DEFAULT_UPCOMING_FILTER,
  filterUpcoming,
  monthKey,
  parseUpcomingFilter,
  toUpcomingItem,
  type UpcomingFilter,
  upcomingQuery,
} from './upcoming-filter';

const listing = (over: Partial<ListingSummary>): ListingSummary => ({
  id: 'x',
  slug: 'x',
  title: 'X',
  titleEn: null,
  eventType: 'CONCERT',
  artists: [],
  venueName: 'Venue',
  province: 'กรุงเทพมหานคร',
  onSaleAt: '2026-10-01T03:00:00.000Z',
  requestCloseAt: '2026-09-30T03:00:00.000Z',
  status: 'OPEN',
  capacity: 10,
  remainingCapacity: 5,
  nearlyFull: false,
  feePercent: 10,
  platformName: 'TicketHub',
  minFaceValueSatang: 200000,
  firstShowAt: '2026-11-01T12:00:00.000Z',
  lastShowAt: null,
  ...over,
});

const items = [
  listing({
    id: 'orbit',
    title: 'ORBIT Live in Chiang Mai',
    artists: ['ORBIT'],
    province: 'เชียงใหม่',
    status: 'CLOSED',
    firstShowAt: '2026-10-29T12:00:00.000Z',
  }),
  listing({
    id: 'lumen',
    title: 'LUMEN Music Festival 2026',
    eventType: 'FESTIVAL',
    artists: ['Mira Sol'],
    province: 'ชลบุรี',
    minFaceValueSatang: 150000,
    firstShowAt: '2026-12-07T12:00:00.000Z',
  }),
  listing({
    id: 'haru',
    title: 'HARU 1st Fan Meeting in Bangkok',
    artists: ['HARU'],
    status: 'FULL',
    minFaceValueSatang: 250000,
    firstShowAt: '2026-11-12T07:00:00.000Z',
  }),
  listing({
    id: 'neon',
    title: 'NEON TIDE Asia Tour',
    venueName: 'อิมแพ็ค อารีน่า',
    nearlyFull: true,
    minFaceValueSatang: null,
    firstShowAt: null,
  }),
].map(toUpcomingItem);

const run = (f: Partial<UpcomingFilter>) =>
  filterUpcoming(items, { ...DEFAULT_UPCOMING_FILTER, ...f });
const ids = (f: Partial<UpcomingFilter>) => run(f).results.map((i) => i.id);

describe('upcoming filter', () => {
  it('sorts by show date with undated events last', () => {
    expect(ids({})).toEqual(['orbit', 'haru', 'lumen', 'neon']);
    expect(ids({ sort: 'late' })).toEqual(['lumen', 'haru', 'orbit', 'neon']);
    expect(ids({ sort: 'price' })).toEqual(['lumen', 'orbit', 'haru', 'neon']);
  });

  it('searches title, artist and venue case-insensitively with every word required', () => {
    expect(ids({ q: 'mira' })).toEqual(['lumen']);
    expect(ids({ q: '  อิมแพ็ค ' })).toEqual(['neon']);
    expect(ids({ q: 'haru bangkok' })).toEqual(['haru']);
    expect(ids({ q: 'haru chiang' })).toEqual([]);
  });

  it('treats open as including nearly full, like the events API', () => {
    expect(ids({ status: 'open' })).toEqual(['lumen', 'neon']);
    expect(ids({ status: 'nearly_full' })).toEqual(['neon']);
    expect(ids({ status: 'closed' })).toEqual(['orbit']);
  });

  it('keeps announced (coming soon) events out of open', () => {
    const soon = toUpcomingItem(listing({ id: 'soon', status: 'COMING_SOON', remainingCapacity: 10 }));
    const { results, counts } = filterUpcoming([...items, soon], {
      ...DEFAULT_UPCOMING_FILTER,
      status: 'coming_soon',
    });
    expect(results.map((i) => i.id)).toEqual(['soon']);
    expect(counts).toMatchObject({ '': 5, open: 2, coming_soon: 1, closed: 1 });
    expect(parseUpcomingFilter({ status: 'coming_soon' }).status).toBe('coming_soon');
  });

  it('counts statuses under the other filters only', () => {
    const { counts } = run({ status: 'closed', type: 'CONCERT' });
    expect(counts).toMatchObject({ '': 3, open: 1, nearly_full: 1, full: 1, closed: 1, ended: 0 });
  });

  it('filters by type, province and Bangkok-time month', () => {
    expect(ids({ type: 'FESTIVAL' })).toEqual(['lumen']);
    expect(ids({ province: 'กรุงเทพมหานคร' })).toEqual(['haru', 'neon']);
    expect(monthKey('2026-10-31T18:00:00.000Z')).toBe('2026-11');
    expect(ids({ month: '2026-11' })).toEqual(['haru']);
  });

  it('round-trips the query string and drops invalid values', () => {
    const f = parseUpcomingFilter({
      q: ' haru ',
      status: 'full',
      province: 'เชียงใหม่',
      month: '2026-11',
      sort: 'price',
    });
    expect(parseUpcomingFilter(Object.fromEntries(new URLSearchParams(upcomingQuery(f))))).toEqual({
      ...f,
      q: 'haru',
    });
    expect(parseUpcomingFilter({ status: 'bogus', month: 'nov', sort: 'random' })).toEqual(
      DEFAULT_UPCOMING_FILTER,
    );
    expect(upcomingQuery(DEFAULT_UPCOMING_FILTER)).toBe('');
  });
});
