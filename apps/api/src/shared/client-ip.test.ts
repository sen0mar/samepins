import type { Request } from 'express';
import { describe, expect, it } from 'vitest';
import { clientIpOf, networkOf } from './client-ip';

const requestFrom = (viewer: string | undefined, socket = '10.42.0.7') =>
  ({
    headers: viewer ? { 'cloudfront-viewer-address': viewer } : {},
    socket: { remoteAddress: socket },
  }) as unknown as Request;

describe("the visitor's address", () => {
  it.each([
    ['198.51.100.10:46532', '198.51.100.10'],
    ['2001:db8:85a3::8a2e:370:7334:46532', '2001:db8:85a3::8a2e:370:7334'],
    ['[2001:db8::1]:46532', '2001:db8::1'],
  ])('comes from CloudFront, without the port: %s', (header, ip) => {
    expect(clientIpOf(requestFrom(header))).toBe(ip);
  });

  it.each([undefined, 'nonsense', '999.1.1.1:80'])(
    'is the connection itself when CloudFront says nothing usable (%s)',
    (header) => {
      expect(clientIpOf(requestFrom(header))).toBe('10.42.0.7');
    },
  );
});

describe('the network one person controls', () => {
  it('is the address itself with IPv4', () => {
    expect(networkOf('198.51.100.10')).toBe('198.51.100.10');
    expect(networkOf('::ffff:198.51.100.10')).toBe('198.51.100.10');
  });

  it('is the first half with IPv6: a home gets billions of addresses', () => {
    expect(networkOf('2001:db8:85a3:1::8a2e:370:7334')).toBe('2001:db8:85a3:1::/64');
    expect(networkOf('2001:0db8:85a3:0001:ffff::1')).toBe('2001:db8:85a3:1::/64');
    expect(networkOf('::1')).toBe('0:0:0:0::/64');
  });
});
