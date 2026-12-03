// Juniper's fulfillment network: three warehouses and three stores.
// Every location holds stock that onX can see, so any of them can fill an
// order: warehouses ship, stores ship, hold for pickup, or hand off to a courier.

export type LocationType = 'warehouse' | 'store';

export interface FulfillmentLocation {
  id: string;
  type: LocationType;
  name: string;
  address1: string;
  city: string;
  stateOrProvince: string;
  zipCodeOrPostalCode: string;
  lat: number;
  lng: number;
  /** What this location can do. */
  canShip: boolean;
  canPickup: boolean;
  canSameDay: boolean;
}

export const LOCATIONS: FulfillmentLocation[] = [
  {
    id: 'WH001', type: 'warehouse', name: 'Portland warehouse',
    address1: '5800 N Basin Ave', city: 'Portland', stateOrProvince: 'OR', zipCodeOrPostalCode: '97217',
    lat: 45.57, lng: -122.70, canShip: true, canPickup: false, canSameDay: false,
  },
  {
    id: 'WH002', type: 'warehouse', name: 'Denver warehouse',
    address1: '4900 Ironton St', city: 'Denver', stateOrProvince: 'CO', zipCodeOrPostalCode: '80239',
    lat: 39.78, lng: -104.84, canShip: true, canPickup: false, canSameDay: false,
  },
  {
    id: 'WH003', type: 'warehouse', name: 'Asheville warehouse',
    address1: '200 Riverside Dr', city: 'Asheville', stateOrProvince: 'NC', zipCodeOrPostalCode: '28801',
    lat: 35.60, lng: -82.56, canShip: true, canPickup: false, canSameDay: false,
  },
  {
    id: 'ST-BKN', type: 'store', name: 'Juniper Brooklyn',
    address1: '120 Smith St', city: 'Brooklyn', stateOrProvince: 'NY', zipCodeOrPostalCode: '11201',
    lat: 40.687, lng: -73.990, canShip: true, canPickup: true, canSameDay: true,
  },
  {
    id: 'ST-CHI', type: 'store', name: 'Juniper Chicago',
    address1: '1000 W Fulton Market', city: 'Chicago', stateOrProvince: 'IL', zipCodeOrPostalCode: '60607',
    lat: 41.887, lng: -87.652, canShip: true, canPickup: true, canSameDay: true,
  },
  {
    id: 'ST-SF', type: 'store', name: 'Juniper San Francisco',
    address1: '800 Valencia St', city: 'San Francisco', stateOrProvince: 'CA', zipCodeOrPostalCode: '94110',
    lat: 37.759, lng: -122.421, canShip: true, canPickup: true, canSameDay: true,
  },
];

export const WAREHOUSE_IDS = LOCATIONS.filter(l => l.type === 'warehouse').map(l => l.id);
export const STORE_IDS = LOCATIONS.filter(l => l.type === 'store').map(l => l.id);

export function getLocation(id: string): FulfillmentLocation | undefined {
  return LOCATIONS.find(l => l.id === id);
}

export function locationName(id: string): string {
  return getLocation(id)?.name ?? id;
}
