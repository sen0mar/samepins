import type { Request } from 'express';
import { isIP, isIPv6 } from 'node:net';

/**
 * The visitor's address, as CloudFront saw it: `CloudFront-Viewer-Address`, which a visitor can't
 * set. Never `req.ip`, which is Traefik's. Without the header (local dev, a call from inside the
 * cluster) it is the connection's own.
 */
export function clientIpOf(req: Request): string {
  const header = req.headers['cloudfront-viewer-address'];
  const viewer = typeof header === 'string' ? withoutPort(header) : '';

  return isIP(viewer) ? viewer : (req.socket.remoteAddress ?? 'unknown');
}

/** `198.51.100.10:46532` or `2001:db8::1:46532`: the port always comes last. */
function withoutPort(address: string): string {
  return address.slice(0, address.lastIndexOf(':')).replace(/^\[|\]$/g, '');
}

/**
 * What one person controls, for a rate limit: an IPv4 address, or the first half of an IPv6 one,
 * because a home gets a whole /64 and could change address for every request.
 */
export function networkOf(ip: string): string {
  const ipv4 = ip.replace(/^::ffff:(?=\d+\.)/i, '');
  if (!isIPv6(ipv4)) return ipv4;

  const [start = '', end] = ipv4.split('::');
  const groups = start ? start.split(':') : [];
  const missing = end === undefined ? 0 : 8 - groups.length - (end ? end.split(':').length : 0);
  const full = [...groups, ...Array<string>(missing).fill('0'), ...(end ? end.split(':') : [])];
  const network = full.slice(0, 4).map((group) => parseInt(group, 16).toString(16));

  return `${network.join(':')}::/64`;
}
