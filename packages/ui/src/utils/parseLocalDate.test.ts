import { parseLocalDate } from './parseLocalDate';

describe('parseLocalDate', () => {
    it('runs in a timezone behind UTC, where parsing a date as UTC shifts it to the previous day', () => {
        expect(new Date('2026-12-20').getDate()).toBe(19);
    });

    it('returns local midnight of the same day', () => {
        const date = parseLocalDate('2026-12-20');

        expect([date.getFullYear(), date.getMonth(), date.getDate(), date.getHours()]).toEqual([
            2026, 11, 20, 0,
        ]);
    });
});
