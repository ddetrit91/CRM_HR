import { describe, expect, it } from 'vitest';
import { fromAnotherSite, readLimited, visitorAddress } from '@/lib/request-guard';
import { contentPolicy } from '@/lib/security-headers';

const h = (o: Record<string, string>) => new Headers(o);

describe('request guard', () => {
  it('knows this computer from a visitor of the link', () => {
    expect(visitorAddress(h({}))).toBe('local');
    expect(visitorAddress(h({ 'cf-connecting-ip': '203.0.113.7' }))).toBe('203.0.113.7');
  });
  it('counts one /64 of IPv6 as one visitor', () => {
    const a = visitorAddress(h({ 'cf-connecting-ip': '2001:db8:1:2:aaaa::1' }));
    expect(a).toBe('2001:db8:1:2');
    expect(visitorAddress(h({ 'cf-connecting-ip': '2001:db8:1:2:b:c:d:e' }))).toBe(a);
    expect(visitorAddress(h({ 'cf-connecting-ip': '2001:db8::1' }))).toBe('2001:db8:0:0');
  });
  it('refuses other sites and a broken Origin without failing', () => {
    expect(fromAnotherSite(h({ host: 'a.test' }))).toBe(false);
    expect(fromAnotherSite(h({ host: 'a.test', origin: 'https://a.test' }))).toBe(false);
    expect(fromAnotherSite(h({ host: 'a.test', origin: 'https://b.test' }))).toBe(true);
    expect(fromAnotherSite(h({ host: 'a.test', origin: 'null' }))).toBe(true);
  });
  it('stops reading a body without content-length at the limit', async () => {
    let sent = 0;
    const body = new ReadableStream({ pull(c) { sent++; c.enqueue(new Uint8Array(1000)); } });
    const request = new Request('http://a.test', { method: 'POST', body, duplex: 'half' } as RequestInit);
    expect(await readLimited(request, 5000)).toBeNull();
    expect(sent).toBeLessThan(10);
    const small = await readLimited(new Request('http://a.test', { method: 'POST', body: 'привет' }), 5000);
    expect(new TextDecoder().decode(small!)).toBe('привет');
  });
});

it('the policy allows map tiles and no foreign scripts or frames', () => {
  const p = contentPolicy('abc', false, 'https://{s}.tiles.test/{z}/{x}/{y}.png');
  expect(p).toContain('https://*.tiles.test');
  expect(p).toContain("'nonce-abc'");
  expect(p).toContain("frame-ancestors 'none'");
  expect(p).not.toContain('unsafe-eval');
});
