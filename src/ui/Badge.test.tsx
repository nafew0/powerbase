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
    it('exposes the whole number, not the rolling digits', () => {
        render(<StatCounter value={1248} />);
        expect(screen.getByLabelText('1248')).toBeInTheDocument();
    });

    it('never shows negative or fractional points', () => {
        render(<StatCounter value={-3.6} />);
        expect(screen.getByLabelText('0')).toBeInTheDocument();
    });
});
