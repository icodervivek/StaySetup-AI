import type { Project, ValidationResult } from '../../../shared/domain/types';

export function validateProject(project: Project): ValidationResult {
  const c = project.configuration;
  const issues: ValidationResult['issues'] = [];
  const add = (code: string, message: string, severity: 'blocking' | 'warning', field: string) => issues.push({ code, message, severity, field });
  if (!c.property.name) add('missing', 'Property name is required', 'blocking', 'property.name');
  if (!c.property.city) add('missing', 'Property city is required', 'blocking', 'property.city');
  if (!project.contact.phone) add('missing-contact-phone', 'A contact number is required', 'blocking', 'contact.phone');
  if (!Number.isInteger(c.property.totalRooms) || c.property.totalRooms < 1) add('missing', 'Total rooms must be a positive whole number', 'blocking', 'property.totalRooms');
  if (!c.roomTypes.length) add('missing', 'At least one room category is required', 'blocking', 'roomTypes');
  const roomTotal = c.roomTypes.reduce((total, room) => total + Number(room.quantity || 0), 0);
  if (c.property.totalRooms && roomTotal !== c.property.totalRooms) add('room-count-mismatch', `Room categories total ${roomTotal}; property declares ${c.property.totalRooms}`, 'blocking', 'roomTypes');
  const names = new Set<string>();
  for (const room of c.roomTypes) {
    const key = room.name.toLowerCase();
    if (!room.name || !Number.isInteger(room.quantity) || room.quantity < 1) add('invalid-room', 'Every room category needs a positive quantity', 'blocking', 'roomTypes');
    if (room.rate !== null && (!Number.isFinite(room.rate) || room.rate < 0)) add('invalid-rate', `Invalid rate for ${room.name}`, 'blocking', 'roomTypes');
    if (names.has(key)) add('duplicate-room', `Duplicate room category: ${room.name}`, 'warning', 'roomTypes');
    names.add(key);
  }
  if (!c.policies.checkIn || !c.policies.checkOut) add('missing-policy', 'Check-in and checkout times are recommended before handoff', 'warning', 'policies');
  for (const conflict of project.conflicts) add('conflict', String(conflict.message || 'Conflicting source values need review'), 'blocking', String(conflict.field || 'configuration'));
  const blocking = issues.filter(issue => issue.severity === 'blocking');
  const checks = [Boolean(c.property.name && c.property.city), c.property.totalRooms > 0, c.roomTypes.length > 0, c.roomTypes.length > 0 && !issues.some(issue => issue.field === 'roomTypes' && issue.severity === 'blocking'), Boolean(c.policies.checkIn && c.policies.checkOut), c.facilities.confirmed || c.facilities.restaurant !== null || c.facilities.banquet !== null || c.facilities.inventory !== null || c.facilities.otherFacilities.length];
  return { ready: blocking.length === 0, progress: Math.round(checks.filter(Boolean).length / checks.length * 100), issues };
}
