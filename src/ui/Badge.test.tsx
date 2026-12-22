import '@testing-library/jest-dom/vitest';
import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Badge } from './Badge';
import { StatCounter } from './StatCounter';

describe('Badge', () => {
    it('names the badge for screen readers', () => {
        render(<Badge kind="gold" />);
        expect(screen.getByRole('img', { name: 'Gold badge' })).toBeInTheDocument();
    });

    it('marks badges that are not earned yet', () => {
        render(<Badge kind="silver" locked />);
        expect(screen.getByRole('img', { name: 'Silver badge (locked)' })).toBeInTheDocument();
    });
});

describe('StatCounter', () => {
    const spoken = (value: number) => render(<StatCounter value={value} />).container.querySelector('.sr-only')?.textContent;

    it('exposes the whole number, not the rolling digits', () => {
        expect(spoken(1248)).toBe('1,248');
        for (const digit of screen.getAllByText('7')) expect(digit.closest('[aria-hidden="true"]')).not.toBeNull();
    });

    it('never shows negative or fractional points', () => {
        expect(spoken(-3.4)).toBe('0');
    });
});
