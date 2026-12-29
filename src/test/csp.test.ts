// @vitest-environment node
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const read = (name: string) => readFileSync(new URL(`../../${name}`, import.meta.url), 'utf8');

describe('the rules a browser gets with the page (nginx.conf)', () => {
    const policy = /add_header Content-Security-Policy "([^"]+)"/.exec(read('nginx.conf'))?.[1] ?? '';
    const scripts = /script-src ([^;]+)/.exec(policy)?.[1] ?? '';

    it('allow the script inside index.html and no other', () => {
        const inside = [...read('index.html').matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].map(match => `'sha256-${createHash('sha256').update(match[1]).digest('base64')}'`);
        expect(inside).toHaveLength(1);
        expect(scripts.match(/'sha256-[^']+'/g)).toEqual(inside);
        expect(scripts).not.toMatch(/unsafe|\*|https:\s|data:/);
    });

    it('are the same on our own server (deploy/native)', () => {
        expect(/add_header Content-Security-Policy "([^"]+)"/.exec(read('deploy/native/powerbase-headers.conf'))?.[1]).toBe(policy);
    });

    it('keep the page out of other sites and other addresses out of the page', () => {
        for (const rule of ["object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"]) expect(policy).toContain(rule);
    });
});
