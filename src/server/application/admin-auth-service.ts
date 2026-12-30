import { createHmac, timingSafeEqual } from 'node:crypto';
import type { Request, Response } from 'express';
import { env } from '../config/env';

function secretMatches(input: unknown, expected: string) {
  const left = Buffer.from(String(input || ''));
  const right = Buffer.from(expected);
  return left.length === right.length && timingSafeEqual(left, right);
}

export class AdminAuthService {
  login(email: unknown, password: unknown) {
    if (!secretMatches(email, env.adminEmail) || !secretMatches(password, env.adminPassword)) return null;
    const expires = Date.now() + 8 * 60 * 60 * 1000;
    const token = this.sign(`${env.adminEmail}|${expires}`);
    return { token, email: env.adminEmail };
  }

  logout(_req: Request) { /* Cookie clearing is handled by the response. Tokens expire automatically. */ }

  isAuthenticated(req: Request) {
    const token = this.cookieValue(req, 'roomnexa_admin');
    return Boolean(this.verify(token));
  }

  email(req: Request) { return this.verify(this.cookieValue(req, 'roomnexa_admin'))?.email || env.adminEmail; }

  setCookie(res: Response, token: string, maxAge = 60 * 60 * 8) {
    const secure = env.nodeEnv === 'production' ? '; Secure' : '';
    res.setHeader('set-cookie', `roomnexa_admin=${token}; HttpOnly; SameSite=Lax; Path=/; Max-Age=${maxAge}${secure}`);
  }

  private cookieValue(req: Request, name: string) {
    return (req.headers.cookie || '').split(';').map(item => item.trim()).find(item => item.startsWith(`${name}=`))?.slice(name.length + 1) || '';
  }

  private sign(value: string) { return `${Buffer.from(value).toString('base64url')}.${this.signature(value)}`; }

  private verify(token: string) {
    const [encoded, signature] = token.split('.');
    if (!encoded || !signature) return null;
    let value = '';
    try { value = Buffer.from(encoded, 'base64url').toString('utf8'); } catch { return null; }
    const expected = this.signature(value);
    const valid = signature.length === expected.length && timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
    const [email, expiresText] = value.split('|');
    const expires = Number(expiresText);
    return valid && email === env.adminEmail && Number.isFinite(expires) && expires > Date.now() ? { email, expires } : null;
  }

  private signature(value: string) { return createHmac('sha256', env.adminPassword).update(value).digest('base64url'); }
}
