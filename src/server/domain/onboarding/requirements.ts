import type { Project, Requirement } from '../../../shared/domain/types';

export function getNextRequirement(project: Project): Requirement {
  const c = project.configuration;
  if (!c.property.name) return { key: 'property', label: 'your hotel or property name', example: 'The property is called Riverstone Hotel' };
  if (!c.property.city) return { key: 'city', label: 'the city and country where the property is located', example: 'The property is in Ranchi, India' };
  if (!c.property.totalRooms) return { key: 'totalRooms', label: 'the total number of rooms', example: 'We have 50 rooms in total' };
  if (!c.roomTypes.length) return { key: 'roomTypes', label: 'your room categories and how many rooms are in each', example: '10 Deluxe rooms and 40 Budget rooms' };
  const roomTotal = c.roomTypes.reduce((total, room) => total + room.quantity, 0);
  if (roomTotal !== c.property.totalRooms) return { key: 'roomTypes', label: `the remaining room allocation; categories currently total ${roomTotal} but the property has ${c.property.totalRooms}`, example: 'Add 5 rooms to the Budget category' };
  if (!c.policies.checkIn || !c.policies.checkOut) return { key: 'policies', label: 'your standard check-in and checkout times', example: 'Check-in is 2 PM and checkout is 11 AM' };
  if (!c.facilities.confirmed && c.facilities.restaurant === null && c.facilities.banquet === null && c.facilities.inventory === null && !c.facilities.otherFacilities.length) return { key: 'facilities', label: 'whether you offer a restaurant, banquet hall, or other facilities', example: 'We have a restaurant, but no banquet hall' };
  return { key: 'complete', label: 'optional facilities, rates, or operating notes' };
}
