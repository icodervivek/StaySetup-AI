import assert from 'node:assert/strict';
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const testDb = await mkdtemp(path.join(os.tmpdir(), 'roomnexa-api-'));
process.env.ROOMNEXA_DB_PATH = path.join(testDb, 'db.json');
process.env.GROQ_API_KEY = '';
const { app } = await import('../server/index');
const server = app.listen(0);
await new Promise<void>(resolve => server.once('listening', () => resolve()));
const address = server.address();
if (!address || typeof address === 'string') throw new Error('Test server did not bind to a port');
const base = `http://127.0.0.1:${address.port}`;
let ownerToken = '';
const json = async (url: string, options?: RequestInit) => { const response = await fetch(`${base}${url}`, { ...options, headers: { ...(ownerToken ? { 'x-owner-token': ownerToken } : {}), ...(options?.headers || {}) } }); return { response, data: await response.json() as any }; };

try {
  let result = await json('/api/health'); assert.equal(result.response.status, 200); assert.equal(result.data.ok, true);
  result = await json('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firstName: 'Missing', email: 'missing@example.com', propertyName: 'Incomplete', consent: false }) }); assert.equal(result.response.status, 422);
  result = await json('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firstName: 'Missing', email: 'missing@example.com', propertyName: 'Incomplete', consent: true }) }); assert.equal(result.response.status, 422); assert.match(result.data.error, /contact number/i);
  result = await json('/api/projects', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ firstName: 'Vivek', lastName: 'Pramanik', email: 'owner@example.com', phone: '+91 98765 43210', propertyName: 'Riverstone Hotel', city: 'Ranchi, India', consent: true }) }); assert.equal(result.response.status, 201); const id = result.data.id; ownerToken = result.data.accessToken; assert.ok(ownerToken);
  result = await json(`/api/projects/${id}`, { headers: { 'x-owner-token': 'invalid-token' } }); assert.equal(result.response.status, 403);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'I have total 50 rooms and the rate is 500 rupees each the check-in time is 10 a.m. and the checkout time is 12 p.m.' }) }); assert.equal(result.response.status, 200); assert.equal(result.data.configuration.property.totalRooms, 50); assert.equal(result.data.configuration.pricing.defaultNightly, 500); assert.equal(result.data.configuration.policies.checkIn, '10 am'); assert.equal(result.data.configuration.policies.checkOut, '12 pm'); assert.match(result.data.messages.at(-1).text, /50 total rooms|nightly rate|check-in at|checkout at/i); assert.equal(result.data.nextQuestion.key, 'roomTypes');
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'We have 10 Deluxe rooms and 40 Budget rooms' }) }); assert.equal(result.data.configuration.roomTypes.length, 2); assert.equal(result.data.configuration.roomTypes.reduce((sum: number, room: any) => sum + room.quantity, 0), 50);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'We do not have a restaurant, but we have a banquet hall' }) }); assert.equal(result.data.configuration.facilities.restaurant, false); assert.equal(result.data.configuration.facilities.banquet, true);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Actually, we do not offer a banquet hall' }) }); assert.equal(result.data.configuration.facilities.banquet, false); assert.match(result.data.messages.at(-1).text, /no banquet hall|complete|optional/i);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'I do not have anything else to add' }) }); assert.equal(result.data.nextQuestion.key, 'complete'); assert.doesNotMatch(result.data.messages.at(-1).text, /Please send:/i); assert.match(result.data.messages.at(-1).text, /ready|submit|finished/i);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Do you have my contact number?' }) }); assert.equal(result.data.configuration.facilities.restaurant, false); assert.match(result.data.messages.at(-1).text, /contact number saved/i); assert.match(result.data.messages.at(-1).text, /\+91 98765 43210/);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'Contact number: +91 91234 56789' }) }); assert.equal(result.data.contact.phone, '+91 91234 56789'); assert.match(result.data.messages.at(-1).text, /contact number/i);
  result = await json(`/api/projects/${id}/messages`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ message: 'What is my contact number?' }) }); assert.match(result.data.messages.at(-1).text, /\+91 91234 56789/);
  result = await json(`/api/projects/${id}/submit`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{}' }); assert.equal(result.response.status, 200); assert.equal(result.data.validation.ready, true, JSON.stringify(result.data.validation));
  result = await json('/api/admin/projects'); assert.equal(result.response.status, 401);
  result = await json('/api/admin/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ email: 'admin@roomnexa.local', password: process.env.ADMIN_PASSWORD || 'Roomnexa@Admin2026!' }) }); assert.equal(result.response.status, 200); const cookie = result.response.headers.get('set-cookie')?.split(';')[0]; assert.ok(cookie);
  result = await json('/api/admin/projects', { headers: { cookie: cookie! } }); assert.equal(result.response.status, 200); assert.equal(result.data.projects.length, 1); assert.equal(result.data.projects[0].id, id);
  result = await json(`/api/admin/projects/${id}`, { headers: { cookie: cookie! } }); assert.equal(result.response.status, 200); assert.equal(result.data.messages.length, 16); assert.equal(result.data.configuration.pricing.defaultNightly, 500);
  result = await json(`/api/projects/${id}/review`, { method: 'POST', headers: { cookie: cookie!, 'content-type': 'application/json' }, body: JSON.stringify({ action: 'approve', reason: 'Reviewed and approved in smoke test' }) }); assert.equal(result.response.status, 200); assert.equal(result.data.status, 'approved'); assert.equal(result.data.approvedVersion.version, 1);
  console.log('Modern smoke tests passed: Express API, natural extraction, memory, validation, admin auth, and admin detail.');
} finally {
  await new Promise<void>(resolve => server.close(() => resolve()));
  await rm(testDb, { recursive: true, force: true });
}
