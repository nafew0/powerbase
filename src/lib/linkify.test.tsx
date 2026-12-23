import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, expect, it } from 'vitest';
import { linkify } from './linkify';

afterEach(cleanup);
const show = (text: string, mentions = false) => render(<MemoryRouter><p>{linkify(text, { mentions })}</p></MemoryRouter>);

it('links addresses and leaves the full stop outside', () => {
    const { container } = show('See https://example.com/a?b=1. Or (www.example.org), thanks.');
    expect(screen.getAllByRole('link').map(a => a.getAttribute('href'))).toEqual(['https://example.com/a?b=1', 'https://www.example.org']);
    expect(container.textContent).toBe('See https://example.com/a?b=1. Or (www.example.org), thanks.');
});

it('never links other schemes or markup', () => {
    show('javascript:alert(1) <a href="x">data:text/html,1</a>');
    expect(screen.queryAllByRole('link')).toHaveLength(0);
});

it('links names only where asked', () => {
    show('@maya hello', true);
    expect(screen.getByRole('link').getAttribute('href')).toBe('/profile/maya');
    cleanup();
    show('@maya hello');
    expect(screen.queryByRole('link')).toBeNull();
});
