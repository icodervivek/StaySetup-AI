import { z } from 'zod';
import type { Project, Update } from '../../../shared/domain/types';
import { cleanText, extractPhone } from '../projects/project-domain';

export const extractionSchema = z.object({
  updates: z.array(z.object({
    kind: z.enum(['totalRooms', 'city', 'roomType', 'rate', 'checkIn', 'checkOut', 'restaurant', 'banquet', 'inventory', 'facility', 'phone', 'confirm'] as const),
    name: z.string().optional(), value: z.union([z.string(), z.number(), z.boolean()]).optional(), quantity: z.number().optional(), rate: z.number().optional(), confidence: z.number().optional()
  })).default([]),
  responseStyle: z.string().optional()
});

export type ExtractionResult = z.infer<typeof extractionSchema>;

export function applyUpdate(project: Project, update: Update) {
  const c = project.configuration;
  if (update.kind === 'totalRooms' && Number(update.quantity || update.value) > 0) c.property.totalRooms = Number(update.quantity || update.value);
  if (update.kind === 'city' && update.value) c.property.city = cleanText(update.value);
  if (update.kind === 'checkIn' && update.value) c.policies.checkIn = cleanText(update.value);
  if (update.kind === 'checkOut' && update.value) c.policies.checkOut = cleanText(update.value);
  if (update.kind === 'rate' && Number(update.rate || update.value) > 0) c.pricing.defaultNightly = Number(update.rate || update.value);
  if (update.kind === 'restaurant' && typeof update.value === 'boolean') c.facilities.restaurant = update.value;
  if (update.kind === 'banquet' && typeof update.value === 'boolean') c.facilities.banquet = update.value;
  if (update.kind === 'inventory' && typeof update.value === 'boolean') c.facilities.inventory = update.value;
  if (update.kind === 'phone' && update.value) project.contact.phone = cleanText(update.value);
  if (update.kind === 'confirm') c.facilities.confirmed = true;
  if (update.kind === 'facility' && update.name) {
    const value = cleanText(update.name);
    if (value && !c.facilities.otherFacilities.some(item => item.toLowerCase() === value.toLowerCase())) c.facilities.otherFacilities.push(value);
  }
  if (update.kind === 'roomType' && update.name && Number(update.quantity) > 0) {
    const name = cleanText(update.name);
    const existing = c.roomTypes.find(room => room.name.toLowerCase() === name.toLowerCase());
    if (existing) { existing.quantity = Number(update.quantity); if (Number(update.rate) > 0) existing.rate = Number(update.rate); }
    else c.roomTypes.push({ name, quantity: Number(update.quantity), rate: Number(update.rate) > 0 ? Number(update.rate) : null, source: 'conversation', confidence: update.confidence || 0.9 });
  }
}

export function deterministicExtract(project: Project, message: string): string[] {
  const c = project.configuration;
  const before = structuredClone(c);
  const beforePhone = project.contact.phone;
  const normalized = message.replace(/([ap])\.m\.?/gi, '$1m');
  const text = normalized.toLowerCase();
  const total = normalized.match(/(?:total\s+(?:rooms?\s*)?|rooms?\s+in\s+total)\s*(?:is|are|:|=)?\s*(\d+)|(?:have|with)\s+(\d+)\s+rooms?\s+(?:in\s+total|altogether|overall)/i);
  if (total) applyUpdate(project, { kind: 'totalRooms', quantity: Number(total[1] || total[2]) });
  const city = normalized.match(/\b(?:in|at)\s+([A-Z][a-z]+(?:[ ,]+[A-Z][a-z]+)*)/);
  if (city && !c.property.city) applyUpdate(project, { kind: 'city', value: city[1].trim() });
  const rate = normalized.match(/(?:rate|price|cost|tariff)\s*(?:is|of|:|=)?\s*(?:₹|rs\.?|inr)?\s*([\d,]+)|(?:₹|rs\.?|inr)\s*([\d,]+)|([\d,]+)\s*(?:rupees?|per\s+night|nightly)\b/i);
  if (rate) applyUpdate(project, { kind: 'rate', value: Number((rate[1] || rate[2] || rate[3]).replace(/,/g, '')) });
  const phone = extractPhone(normalized);
  if (phone) applyUpdate(project, { kind: 'phone', value: phone });
  const timePair = normalized.match(/check[- ]?in(?:\s+time)?\s*(?:(?:is|at)\s*)?([0-9]{1,2}(?::[0-9]{2})?\s*(?:am|pm)?).*?check[- ]?out(?:\s+time)?\s*(?:(?:is|at)\s*)?([0-9]{1,2}(?::[0-9]{2})?\s*(?:am|pm)?)/i);
  if (timePair) { applyUpdate(project, { kind: 'checkIn', value: timePair[1].trim() }); applyUpdate(project, { kind: 'checkOut', value: timePair[2].trim() }); }
  else {
    const checkIn = normalized.match(/check[- ]?in(?:\s+time)?\s*(?:(?:is|at)\s*)?([0-9]{1,2}(?::[0-9]{2})?\s*(?:am|pm)?)/i);
    const checkOut = normalized.match(/check[- ]?out(?:\s+time)?\s*(?:(?:is|at)\s*)?([0-9]{1,2}(?::[0-9]{2})?\s*(?:am|pm)?)/i);
    if (checkIn) applyUpdate(project, { kind: 'checkIn', value: checkIn[1].trim() });
    if (checkOut) applyUpdate(project, { kind: 'checkOut', value: checkOut[1].trim() });
  }
  const categoryHint = /\b(deluxe|budget|suite|standard|family|premium|executive|category|categories)\b/i.test(normalized);
  if (categoryHint) {
    const matches = normalized.matchAll(/(\d+)\s+(?:rooms?\s+)?(?:of\s+)?([a-z][a-z0-9 -]*?)(?=\s+rooms?\b|,|\s+and\s+|\s*&\s*|$)/gi);
    for (const match of matches) {
      const name = cleanText(match[2]).replace(/\s+rooms?$/i, '');
      if (name && !/total|rate|room category/i.test(name)) applyUpdate(project, { kind: 'roomType', name, quantity: Number(match[1]) });
    }
  }
  const noRestaurant = /no restaurant|without restaurant|(?:don'?t|do not)\s+(?:have|offer|provide)\s+(?:a )?(?:restaurant|dining room|breakfast service)/i.test(text);
  const hasRestaurant = /restaurant|dining room|breakfast service/i.test(text);
  if (noRestaurant) applyUpdate(project, { kind: 'restaurant', value: false }); else if (hasRestaurant) applyUpdate(project, { kind: 'restaurant', value: true });
  const noBanquet = /no banquet|without banquet|(?:don'?t|do not)\s+(?:have|offer|provide)\s+(?:a )?(?:banquet|event|function|conference|wedding)?\s*hall/i.test(text);
  const hasBanquet = /banquet|event hall|conference hall|function hall|wedding hall/i.test(text);
  if (noBanquet) applyUpdate(project, { kind: 'banquet', value: false }); else if (hasBanquet) applyUpdate(project, { kind: 'banquet', value: true });
  const noInventory = /no inventory|without inventory|(?:don'?t|do not)\s+(?:keep|offer|provide|have)\s+(?:inventory|stock)/i.test(text);
  const hasInventory = /inventory|stock management|keep supplies|keep stock/i.test(text);
  if (noInventory) applyUpdate(project, { kind: 'inventory', value: false }); else if (hasInventory) applyUpdate(project, { kind: 'inventory', value: true });
  if (/^\s*(no|none|nothing|nothing else|no more|not anything|that'?s all|all done)\b|don'?t have anything (else )?to add|do not have anything (else )?to add|no other (facilit|detail|service)/i.test(text)) applyUpdate(project, { kind: 'confirm' });
  const genericFacility = normalized.match(/(?:we\s+(?:also\s+)?(?:offer|have|provide)|there\s+(?:is|are)|guests?\s+can)\s+(?:an?\s+|the\s+)?(.+?)(?:[.!?]|$)/i);
  if (genericFacility && !/room|check[- ]?in|check[- ]?out|banquet|hall|restaurant|dining|inventory|stock|no |without |don'?t|do not/.test(text)) applyUpdate(project, { kind: 'facility', name: genericFacility[1] });
  const facts: string[] = [];
  if (before.property.totalRooms !== c.property.totalRooms) facts.push(`${c.property.totalRooms} total rooms`);
  if (before.pricing.defaultNightly !== c.pricing.defaultNightly) facts.push(`a nightly rate of ₹${c.pricing.defaultNightly}`);
  if (before.policies.checkIn !== c.policies.checkIn) facts.push(`check-in at ${c.policies.checkIn}`);
  if (before.policies.checkOut !== c.policies.checkOut) facts.push(`checkout at ${c.policies.checkOut}`);
  if (JSON.stringify(before.roomTypes) !== JSON.stringify(c.roomTypes) && c.roomTypes.length) facts.push(c.roomTypes.map(room => `${room.quantity} ${room.name}`).join(' and '));
  if (before.facilities.restaurant !== c.facilities.restaurant) facts.push(c.facilities.restaurant ? 'a restaurant' : 'no restaurant');
  if (before.facilities.banquet !== c.facilities.banquet) facts.push(c.facilities.banquet ? 'a banquet hall' : 'no banquet hall');
  if (before.facilities.inventory !== c.facilities.inventory) facts.push(c.facilities.inventory ? 'inventory management' : 'no inventory management');
  if (beforePhone !== project.contact.phone) facts.push(`contact number ${project.contact.phone}`);
  if (JSON.stringify(before.facilities.otherFacilities) !== JSON.stringify(c.facilities.otherFacilities) && c.facilities.otherFacilities.length) facts.push(c.facilities.otherFacilities.at(-1)!);
  return [...new Set(facts)];
}
