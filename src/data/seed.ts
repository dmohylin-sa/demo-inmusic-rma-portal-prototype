// Sample data for the inMusic RMA & Support Portal demo. Every organisation, person, ticket and RMA here is fictional.
// Dates are relative to today (daysAgoIso / hoursAgoIso), so the demo always looks current. Everything else is fixed,
// so the demo looks the same on every load.
import type {
  ActivityItem, AuditEvent, Condition, CsatPoint, DbState, Department, FileArea, FileKind, LoginEvent, Note,
  Notification, Organisation, ProformaContact, Product, ProductFile, Rma, RmaField, SapRegion, ServiceCentre,
  SparePart, StatusKey, Territory, User, Warranty, WorkOrder,
} from './types';
import { BRANDS } from './constants';
import { dayjs, daysAgoIso, hoursAgoIso } from '../lib/format';
import { makeSerial, prettySerial } from '../lib/serial';
import { centreForCountry, checkPop, evaluateRequest, territoryOf } from '../lib/rules';

export const DEMO_PASSWORD = 'demo1234';

// ------------------------------------------------------------------ helpers

/**
 * `days` ago at `hour`. Today's events are placed a few hours back, so nothing lands in the future. Milliseconds are
 * zeroed so events at the same day and hour tie exactly and sort the same way on every load.
 */
function at(days: number, hour = 10): string {
  return days > 0 ? dayjs(daysAgoIso(days, hour)).millisecond(0).toISOString() : hoursAgoIso(Math.max(0.2, 6 - hour / 4));
}
const minutesAgoIso = (minutes: number) => dayjs().subtract(minutes, 'minute').toISOString();
const inDaysIso = (days: number, hour = 15) =>
  dayjs().add(days, 'day').hour(hour).minute(0).second(0).millisecond(0).toISOString();

function must<T>(value: T | undefined | null, what: string): T {
  if (value === undefined || value === null) throw new Error(`Sample data: ${what} not found`);
  return value;
}

// ------------------------------------------------------------------ service centres

function buildCentres(): ServiceCentre[] {
  return [
    {
      id: 'US-RNO', code: 'US', name: 'inMusic Reno Service Centre', type: 'Internal', country: 'US',
      address: '1200 Service Way, Reno, NV 89502, USA', regions: ['US'], courier: 'UPS',
      locations: ['GI-BAY-1', 'A-01', 'A-02', 'A-03', 'B-01', 'B-02', 'ISO-RACK', 'QA-SHELF'],
    },
    {
      id: 'UK-ASV', code: 'UK', name: 'inMusic Ash Vale Service Centre', type: 'Internal', country: 'UK',
      address: 'Unit 4, Vale Business Park, Ash Vale GU12 5XX, UK', regions: ['UK', 'IE'], courier: 'DPD',
      locations: ['GI-1', 'R-01', 'R-02', 'R-03', 'ISO-1', 'QA-1'],
    },
    {
      id: 'CA-3P', code: 'CA', name: '3P Service Centre - Canada', type: '3P', orgId: 'ACC-3001', country: 'CA',
      address: 'Partner site, Mississauga, ON, Canada', regions: ['CA'], courier: 'Purolator',
      locations: ['IN-1', 'S-01', 'S-02'],
    },
    {
      id: 'DE-3P', code: 'DE', name: '3P Service Centre - Germany', type: '3P', orgId: 'ACC-3002', country: 'DE',
      address: 'Partner site, Krefeld region, Germany', regions: ['DE', 'AT', 'CH'], courier: 'DHL',
      locations: ['WE-1', 'L-01', 'L-02'],
    },
    {
      id: 'BNL-3P', code: 'BNL', name: '3P Service Centre - BENELUX', type: '3P', orgId: 'ACC-3003', country: 'BE',
      address: 'Partner site, Antwerp, Belgium', regions: ['NL', 'BE', 'LU'], courier: 'PostNL',
      locations: ['ONTV-1', 'W-01', 'W-02', 'ISO-B'],
    },
    {
      id: 'ES-3P', code: 'ES', name: '3P Service Centre - Spain', type: '3P', orgId: 'ACC-3004', country: 'ES',
      address: 'Partner site, Barcelona, Spain', regions: ['ES', 'PT'], courier: 'SEUR',
      locations: ['REC-1', 'T-01'],
    },
  ];
}

// ------------------------------------------------------------------ partner organisations

type OrgSeed = Omit<Organisation, 'status' | 'territories' | 'createdAt'> & { status?: Organisation['status']; createdAgo: number };

function org(o: OrgSeed): Organisation {
  const { createdAgo, status, ...rest } = o;
  return { ...rest, status: status ?? 'active', territories: [territoryOf(o.country)], createdAt: daysAgoIso(createdAgo) };
}

function buildOrgs(): Organisation[] {
  return [
    org({
      id: 'ACC-1001', name: 'Harmony Music Store', type: 'retailer', country: 'US', centreIds: ['US-RNO'],
      returnRights: true, repairRights: true, labelEligible: true,
      brands: ['Akai Professional', 'Denon DJ', 'Numark', 'Rane', 'Alesis', 'M-Audio', 'SoundSwitch'],
      billing: '45 Westminster St, Providence, RI 02903, USA', phone: '+1 401 555 0142', email: 'service@harmonymusic.example',
      stores: [
        { id: 'S-PVD', name: 'Providence (flagship)', address: '45 Westminster St, Providence, RI 02903, USA', zip: '02903' },
        { id: 'S-BOS', name: 'Boston', address: '210 Newbury St, Boston, MA 02116, USA', zip: '02116' },
        { id: 'S-HFD', name: 'Hartford', address: '88 Pratt St, Hartford, CT 06103, USA', zip: '06103' },
      ],
      createdAgo: 820,
    }),
    org({
      id: 'ACC-1002', name: 'Soundwave Pro Audio', type: 'retailer', country: 'UK', centreIds: ['UK-ASV'],
      returnRights: true, repairRights: true, labelEligible: true,
      brands: ['Akai Professional', 'Denon DJ', 'Numark', 'Rane', 'Moog'],
      billing: '12 Oldham St, Manchester M1 1JN, UK', phone: '+44 161 555 0198', email: 'returns@soundwave.example',
      stores: [
        { id: 'S-MAN', name: 'Manchester', address: '12 Oldham St, Manchester M1 1JN, UK', zip: 'M1 1JN' },
        { id: 'S-LDS', name: 'Leeds', address: '7 Call Lane, Leeds LS1 6DT, UK', zip: 'LS1 6DT' },
      ],
      createdAgo: 760,
    }),
    org({
      id: 'ACC-1003', name: 'Beat Street DJ Supply', type: 'retailer', country: 'US', centreIds: ['US-RNO'],
      returnRights: true, repairRights: false, labelEligible: false,
      brands: ['Denon DJ', 'Numark', 'Rane', 'Alesis'],
      billing: '901 E 6th St, Austin, TX 78702, USA', phone: '+1 512 555 0110', email: 'support@beatstreet.example',
      stores: [{ id: 'S-AUS', name: 'Austin', address: '901 E 6th St, Austin, TX 78702, USA', zip: '78702' }],
      createdAgo: 690,
    }),
    org({
      id: 'ACC-1004', name: 'De Muziekhoek', type: 'retailer', country: 'NL', centreIds: ['BNL-3P'],
      returnRights: true, repairRights: true, labelEligible: true,
      brands: ['Akai Professional', 'Denon DJ', 'Alesis', 'SoundSwitch'],
      billing: 'Prinsengracht 300, 1016 HW Amsterdam, NL', phone: '+31 20 555 0177', email: 'service@muziekhoek.example',
      stores: [{ id: 'S-AMS', name: 'Amsterdam', address: 'Prinsengracht 300, 1016 HW Amsterdam, NL', zip: '1016 HW' }],
      createdAgo: 640,
    }),
    org({
      id: 'ACC-1005', name: 'Groove Corner Music', type: 'retailer', status: 'suspended', country: 'US', centreIds: ['US-RNO'],
      returnRights: true, repairRights: false, labelEligible: false,
      brands: ['Akai Professional', 'Numark', 'M-Audio', 'Alesis'],
      billing: '1450 N High St, Columbus, OH 43201, USA', phone: '+1 614 555 0133', email: 'hello@groovecorner.example',
      stores: [{ id: 'S-CMH', name: 'Columbus', address: '1450 N High St, Columbus, OH 43201, USA', zip: '43201' }],
      createdAgo: 300,
    }),
    org({
      id: 'ACC-2001', name: 'Pacific Rim Audio Distribution', type: 'distributor', country: 'AU', centreIds: [],
      returnRights: false, repairRights: false, labelEligible: false, brands: [...BRANDS],
      billing: 'Sydney NSW 2000, Australia', phone: '+61 2 5550 1234', email: 'service@pacificrim.example', stores: [],
      createdAgo: 900,
    }),
    org({
      id: 'ACC-2002', name: 'Nordic Sound Import', type: 'distributor', country: 'SE', centreIds: [],
      returnRights: false, repairRights: false, labelEligible: false, brands: [...BRANDS],
      billing: 'Stockholm, Sweden', phone: '+46 8 555 0100', email: 'info@nordicsound.example', stores: [],
      createdAgo: 870,
    }),
    org({
      id: 'ACC-3001', name: 'Maple Leaf Audio Service', type: '3p', country: 'CA', centreIds: ['CA-3P'],
      returnRights: false, repairRights: false, labelEligible: false, brands: [...BRANDS],
      billing: '2550 Meadowvale Blvd, Mississauga, ON L5N 8C2, Canada', phone: '+1 905 555 0187',
      email: 'service@mapleleaf-service.example', stores: [], createdAgo: 980,
    }),
    org({
      id: 'ACC-3002', name: 'Rheinklang Service GmbH', type: '3p', country: 'DE', centreIds: ['DE-3P'],
      returnRights: false, repairRights: false, labelEligible: false, brands: [...BRANDS],
      billing: 'Hafenstrasse 18, 47809 Krefeld, Germany', phone: '+49 2151 555 0140',
      email: 'service@rheinklang-service.example', stores: [], createdAgo: 950,
    }),
    org({
      id: 'ACC-3003', name: 'BENELUX Service Partner BV', type: '3p', country: 'BE', centreIds: ['BNL-3P'],
      returnRights: false, repairRights: false, labelEligible: false, brands: [...BRANDS],
      billing: 'Noorderlaan 112, 2030 Antwerp, Belgium', phone: '+32 3 555 0162',
      email: 'service@benelux-service.example', stores: [], createdAgo: 930,
    }),
    org({
      id: 'ACC-3004', name: 'Iberia Audio Service SL', type: '3p', country: 'ES', centreIds: ['ES-3P'],
      returnRights: false, repairRights: false, labelEligible: false, brands: [...BRANDS],
      billing: 'Carrer de Pallars 85, 08018 Barcelona, Spain', phone: '+34 93 555 0119',
      email: 'service@es-service.example', stores: [], createdAgo: 910,
    }),
  ];
}

// ------------------------------------------------------------------ PROFORMA contacts

function buildProforma(): ProformaContact[] {
  return [
    {
      id: 'PF-0001', name: 'Kira Vale', kind: 'Artist', country: 'US', email: 'mgmt@kiravale.example', phone: '+1 310 555 0166',
      address: '1550 N Vine St, Los Angeles, CA 90028, USA', note: 'Touring artist - endorsement contract. Priority turnaround.',
      createdBy: 'Olivia Bennett', createdAt: daysAgoIso(120),
    },
    {
      id: 'PF-0002', name: 'Michael Owens', kind: 'End user', country: 'US', email: 'm.owens@mail.example', phone: '+1 775 555 0121',
      address: '33 Lake St, Reno, NV 89501, USA', note: 'Bought from an online store that has closed.',
      createdBy: 'Olivia Bennett', createdAt: daysAgoIso(12),
    },
    {
      id: 'PF-0003', name: 'Sola Reyes', kind: 'Artist', country: 'UK', email: 'mgmt@solareyes.example', phone: '+44 20 5550 0133',
      address: '18 Brick Lane, London E1 6RF, UK', note: 'Festival season - loan unit agreed with Artist Relations.',
      createdBy: 'Tom Fischer', createdAt: daysAgoIso(33),
    },
  ];
}

// ------------------------------------------------------------------ users

type UserSeed = Omit<User, 'auth' | 'active' | 'createdAt'> & { active?: boolean; createdAgo: number };

/** Partner staff (they belong to an organisation) sign in natively with 2FA; internal staff use company SSO. */
function user(u: UserSeed): User {
  const { active, createdAgo, ...rest } = u;
  return { ...rest, auth: rest.orgId ? 'native' : 'sso', active: active ?? true, createdAt: daysAgoIso(createdAgo) };
}

function buildUsers(): User[] {
  return [
    // The nine people on the sign-in page and in the Demo menu's role switch.
    user({ id: 'u-ret', name: 'Emma Clarke', email: 'emma.clarke@harmonymusic.example', role: 'retailer', orgId: 'ACC-1001', title: 'Store Service Lead, Harmony Music Store', demo: true, createdAgo: 410 }),
    user({ id: 'u-dist', name: 'Kenji Mori', email: 'kenji.mori@pacificrim.example', role: 'distributor', orgId: 'ACC-2001', title: 'Service & Compliance Manager, Pacific Rim Audio', demo: true, createdAgo: 380 }),
    user({ id: 'u-cx', name: 'Olivia Bennett', email: 'olivia.bennett@inmusic.example', role: 'cx', title: 'CX Agent - Americas', demo: true, createdAgo: 520 }),
    user({ id: 'u-gi', name: 'Marcus Reid', email: 'marcus.reid@inmusic.example', role: 'goodsin', centreIds: ['US-RNO'], title: 'Goods-In Lead, Reno', demo: true, createdAgo: 510 }),
    user({ id: 'u-tech', name: 'Jordan Lee', email: 'jordan.lee@inmusic.example', role: 'tech', centreIds: ['US-RNO'], title: 'Service Technician, Reno', demo: true, createdAgo: 480 }),
    user({ id: 'u-tech3p', name: 'Lotte Janssens', email: 'lotte@benelux-service.example', role: 'tech', orgId: 'ACC-3003', title: '3P Technician, BENELUX service partner', demo: true, createdAgo: 300 }),
    user({ id: 'u-mgr', name: 'Priya Shah', email: 'priya.shah@inmusic.example', role: 'deptadmin', dept: 'Service', title: 'Service Operations Manager', demo: true, createdAgo: 600 }),
    user({ id: 'u-comp', name: 'Hannah Weber', email: 'hannah.weber@inmusic.example', role: 'deptadmin', dept: 'Compliance', title: 'Compliance Admin', demo: true, createdAgo: 450 }),
    user({ id: 'u-admin', name: 'Daniel Brooks', email: 'daniel.brooks@inmusic.example', role: 'superadmin', title: 'Service Systems Owner', demo: true, createdAgo: 700 }),

    // Everyone else.
    user({ id: 'u-tech2', name: 'Sam Patel', email: 'sam.patel@inmusic.example', role: 'tech', centreIds: ['US-RNO'], title: 'Service Technician, Reno', createdAgo: 430 }),
    user({ id: 'u-tech4', name: 'Chris Walker', email: 'chris.walker@inmusic.example', role: 'tech', centreIds: ['UK-ASV'], title: 'Service Technician, Ash Vale', createdAgo: 470 }),
    user({ id: 'u-gi2', name: 'Ruth Evans', email: 'ruth.evans@inmusic.example', role: 'goodsin', centreIds: ['UK-ASV'], title: 'Goods-In, Ash Vale', createdAgo: 460 }),
    user({ id: 'u-cx2', name: 'Tom Fischer', email: 'tom.fischer@inmusic.example', role: 'cx', title: 'CX Agent - Europe', createdAgo: 500 }),
    user({ id: 'u-prod', name: 'Grace Kim', email: 'grace.kim@inmusic.example', role: 'deptadmin', dept: 'Product', title: 'Product Marketing Admin', createdAgo: 9 }),
    user({
      id: 'u-ret2', name: 'Liam Hughes', email: 'liam@soundwave.example', role: 'retailer', orgId: 'ACC-1002', title: 'Returns Desk, Soundwave Pro Audio', createdAgo: 350,
      exceptions: { brandsAdd: ['Alesis'], note: 'Also handles Alesis keyboard returns for the Leeds store' },
    }),
    user({ id: 'u-ret3', name: 'Noor Bakker', email: 'noor@muziekhoek.example', role: 'retailer', orgId: 'ACC-1004', title: 'Service, De Muziekhoek', createdAgo: 330 }),
    user({ id: 'u-ret4', name: 'Marco Diaz', email: 'marco@beatstreet.example', role: 'retailer', orgId: 'ACC-1003', title: 'Store Manager, Beat Street DJ Supply', createdAgo: 320 }),
    user({ id: 'u-ret5', name: 'Ben Carter', email: 'ben.carter@groovecorner.example', role: 'retailer', orgId: 'ACC-1005', title: 'Owner, Groove Corner Music', createdAgo: 240 }),
    user({ id: 'u-dist2', name: 'Astrid Lindqvist', email: 'astrid@nordicsound.example', role: 'distributor', orgId: 'ACC-2002', title: 'Product Manager, Nordic Sound Import', createdAgo: 360 }),
    user({ id: 'u-tech5', name: 'Pieter de Vries', email: 'pieter@benelux-service.example', role: 'tech', orgId: 'ACC-3003', title: '3P Technician and goods-in, BENELUX service partner', createdAgo: 290 }),
    user({ id: 'u-tech6', name: 'Jonas Becker', email: 'jonas.becker@rheinklang-service.example', role: 'tech', orgId: 'ACC-3002', title: '3P Technician, Germany service partner', createdAgo: 29 }),
    user({ id: 'u-tech7', name: 'Emily Tremblay', email: 'emily@mapleleaf-service.example', role: 'tech', orgId: 'ACC-3001', title: '3P Technician, Canada service partner', createdAgo: 270 }),
    user({ id: 'u-old', name: 'Javier Ortega', email: 'javier.ortega@es-service.example', role: 'tech', orgId: 'ACC-3004', title: '3P Technician, Spain service partner (left)', active: false, createdAgo: 560 }),
  ];
}

// ------------------------------------------------------------------ products

type StockRow = [usRno: number, ukAsv: number, ca3p: number, de3p: number, bnl3p: number, es3p: number];
const STOCK_CENTRES = ['US-RNO', 'UK-ASV', 'CA-3P', 'DE-3P', 'BNL-3P', 'ES-3P'];
const SAP_REGIONS: SapRegion[] = ['USA', 'CA', 'UK', 'EU', 'JP', 'AU'];

interface ProductSeed {
  id: string;
  pid: string;
  sku: string;
  brand: string;
  name: string;
  short: string;
  category: string;
  eng: string;
  /** The product's main EAN; the regional EANs are derived from it. Null = not assigned yet. */
  ean: string | null;
  eanSkip?: SapRegion[];
  msrp: number;
  trade: number;
  cost: number;
  dnr?: Partial<Record<Territory, boolean>>;
  parts: [sku: string, desc: string, cost: number, stock: StockRow][];
  battery?: boolean;
  /** False for products with no firmware (no firmware recovery video). */
  firmware?: boolean;
  eol?: boolean;
  recall?: { title: string; text: string; sinceAgo: number };
  embargoDays?: number;
  addedAgo: number;
  modified: [days: number, by: string];
}

const PRODUCT_SEEDS: ProductSeed[] = [
  {
    id: 'p-mpclive2', pid: '2670', sku: 'MPCLIVE2', brand: 'Akai Professional', name: 'MPC Live II', short: 'MPC Live II',
    category: 'MIDI Controller w/ Sound Card', eng: 'AK-ENG-2670', ean: '0694318024231', msrp: 1699, trade: 1049, cost: 578,
    battery: true, addedAgo: 720, modified: [9, 'Daniel Brooks'],
    parts: [
      ['MPCL2-PAD-ASSY', 'Pad assembly (16 pads)', 38, [6, 3, 1, 2, 2, 0]],
      ['MPCL2-PSU', 'Internal PSU board', 44, [4, 2, 0, 1, 1, 1]],
      ['MPCL2-LCD', '7" touchscreen module', 96, [2, 1, 0, 1, 1, 0]],
      ['MPCL2-BAT', 'Battery pack', 41, [5, 3, 1, 1, 2, 1]],
      ['MPCL2-ENC', 'Data encoder', 6, [14, 8, 3, 4, 6, 2]],
    ],
  },
  {
    id: 'p-mpcone', pid: '2681', sku: 'MPCONEPLUS', brand: 'Akai Professional', name: 'MPC One+', short: 'MPC One+',
    category: 'MIDI Controller w/ Sound Card', eng: 'AK-ENG-2681', ean: '0694318026112', msrp: 799, trade: 479, cost: 259,
    addedAgo: 540, modified: [16, 'Priya Shah'],
    parts: [
      ['MPC1P-PAD-ASSY', 'Pad assembly (16 pads)', 31, [5, 2, 1, 1, 2, 0]],
      ['MPC1P-LCD', '7" touchscreen module', 88, [3, 1, 0, 1, 1, 0]],
      ['MPC1P-MAIN', 'Main board', 120, [2, 1, 0, 0, 1, 0]],
      ['MPC1P-ENC', 'Data encoder', 5, [12, 6, 2, 3, 5, 2]],
    ],
  },
  {
    id: 'p-mpkmini3', pid: '2410', sku: 'MPKMINI3', brand: 'Akai Professional', name: 'MPK Mini MK3', short: 'MPK Mini MK3',
    category: 'MIDI Controller', eng: 'AK-ENG-2410', ean: '0694318023517', msrp: 119, trade: 69, cost: 37,
    dnr: { USA: true, Canada: true, Europe: true }, addedAgo: 900, modified: [26, 'Daniel Brooks'],
    parts: [
      ['MPKM3-KEYBED', '25-key keybed', 14, [3, 0, 0, 0, 0, 0]],
      ['MPKM3-JOY', 'Pitch / mod joystick', 4, [8, 2, 0, 1, 1, 0]],
      ['MPKM3-USB', 'USB board', 6, [4, 1, 0, 0, 1, 0]],
    ],
  },
  {
    id: 'p-prime4p', pid: '3154', sku: 'PRIME4PLUS', brand: 'Denon DJ', name: 'Prime 4+', short: 'Prime 4+',
    category: 'DJ Player', eng: 'DN-ENG-3154', ean: '0694318025399', msrp: 2499, trade: 1549, cost: 852,
    addedAgo: 610, modified: [4, 'Hannah Weber'],
    parts: [
      ['P4P-JOG-L', 'Jog wheel assembly - left', 62, [3, 2, 1, 1, 1, 0]],
      ['P4P-JOG-R', 'Jog wheel assembly - right', 62, [3, 2, 1, 1, 1, 0]],
      ['P4P-LCD-10', '10" touchscreen module', 210, [2, 1, 0, 1, 0, 0]],
      ['P4P-XFADER', 'Crossfader', 12, [10, 6, 2, 3, 4, 2]],
      ['P4P-PSU', 'Internal PSU', 75, [2, 1, 1, 0, 1, 0]],
    ],
  },
  {
    id: 'p-sc6000', pid: '3022', sku: 'SC6000PRIME', brand: 'Denon DJ', name: 'SC6000 Prime', short: 'SC6000',
    category: 'DJ Player', eng: 'DN-ENG-3022', ean: '0694318021131', msrp: 1699, trade: 1019, cost: 581,
    addedAgo: 820, modified: [12, 'Daniel Brooks'],
    recall: {
      title: 'Jog wheel ribbon cable - ECN-3022-14 (sample recall, demo data)',
      text: 'Units built in a defined batch window: replace the jog wheel ribbon cable per ECN-3022-14 before any other repair. Free of charge for the customer. Internal notice for inMusic staff and service centres only - do not share with partners.',
      sinceAgo: 40,
    },
    parts: [
      ['SC6K-JOG-RIB', 'Jog wheel ribbon cable (ECN-3022-14)', 4, [24, 12, 4, 6, 8, 3]],
      ['SC6K-JOG', 'Jog wheel assembly', 58, [0, 1, 0, 1, 1, 0]],
      ['SC6K-LCD', '10.1" touchscreen', 160, [2, 1, 0, 1, 1, 0]],
      ['SC6K-PSU', 'Internal PSU', 48, [3, 2, 1, 1, 1, 1]],
    ],
  },
  {
    id: 'p-mtxprofx', pid: '1893', sku: 'MIXTRACKPROFX', brand: 'Numark', name: 'Mixtrack Pro FX', short: 'Mixtrack Pro FX',
    category: 'MIDI Controller w/ Sound Card', eng: 'NU-ENG-1893', ean: '0676762122187', eanSkip: ['JP'], msrp: 299, trade: 179, cost: 95,
    dnr: { USA: true, Canada: true }, addedAgo: 760, modified: [33, 'Daniel Brooks'],
    parts: [
      ['MTPFX-JOG', 'Jog wheel', 7, [6, 4, 1, 2, 2, 1]],
      ['MTPFX-XFADER', 'Crossfader', 3, [10, 5, 2, 2, 3, 1]],
      ['MTPFX-MAIN', 'Main board', 28, [2, 2, 0, 1, 1, 0]],
    ],
  },
  {
    id: 'p-pt01', pid: '1204', sku: 'PT01SCRATCH', brand: 'Numark', name: 'PT01 Scratch', short: 'PT01 Scratch',
    category: 'Turntable', eng: 'NU-ENG-1204', ean: '0676762121029', eanSkip: ['JP'], msrp: 129, trade: 75, cost: 41,
    eol: true, firmware: false, addedAgo: 1400, modified: [58, 'Priya Shah'],
    parts: [
      ['PT01-BELT', 'Drive belt', 2, [0, 0, 0, 0, 0, 0]],
      ['PT01-CART', 'Cartridge and stylus', 9, [4, 2, 1, 0, 1, 0]],
      ['PT01-MOTOR', 'Platter motor', 11, [1, 0, 0, 0, 0, 0]],
    ],
  },
  {
    id: 'p-ranone', pid: '4100', sku: 'RANEONE', brand: 'Rane', name: 'ONE', short: 'Rane ONE',
    category: 'MIDI Controller w/ Sound Card', eng: 'RA-ENG-4100', ean: '0694318024897', msrp: 1599, trade: 999, cost: 559,
    addedAgo: 680, modified: [21, 'Priya Shah'],
    parts: [
      ['R1-PLATTER-MOTOR', 'Platter motor', 54, [3, 2, 0, 1, 1, 0]],
      ['R1-PLATTER', 'Platter assembly', 36, [2, 2, 0, 1, 1, 0]],
      ['R1-MAG-XF', 'MAG FOUR crossfader', 38, [5, 3, 1, 1, 2, 1]],
      ['R1-USB-BOARD', 'USB audio board', 47, [2, 1, 0, 0, 1, 0]],
    ],
  },
  {
    id: 'p-air192', pid: '5201', sku: 'AIR1926', brand: 'M-Audio', name: 'AIR 192|6', short: 'AIR 192|6',
    category: 'Audio Interface', eng: 'MA-ENG-5201', ean: '0694318021957', msrp: 199, trade: 119, cost: 63,
    addedAgo: 980, modified: [40, 'Daniel Brooks'],
    parts: [
      ['AIR6-PREAMP', 'Pre-amp board', 18, [4, 2, 1, 1, 1, 0]],
      ['AIR6-OPAMP', 'Output stage op-amp kit', 3, [20, 10, 4, 5, 6, 2]],
      ['AIR6-USB', 'USB-C and DC input board', 7, [5, 3, 1, 1, 2, 1]],
      ['AIR6-KNOB', 'Monitor knob', 1, [40, 25, 10, 10, 12, 5]],
    ],
  },
  {
    id: 'p-recital', pid: '6008', sku: 'RECITALPRO', brand: 'Alesis', name: 'Recital Pro', short: 'Recital Pro',
    category: 'Keyboard', eng: 'AL-ENG-6008', ean: '0694318019398', msrp: 549, trade: 329, cost: 184,
    addedAgo: 1100, modified: [47, 'Priya Shah'],
    parts: [
      ['RCP-KEYBED-88', '88-key hammer-action keybed', 95, [2, 1, 0, 1, 1, 0]],
      ['RCP-MAIN', 'Main board', 42, [3, 1, 1, 1, 1, 0]],
      ['RCP-SPK', 'Speaker pair', 18, [4, 2, 1, 1, 2, 1]],
      ['RCP-KEY-CONTACT', 'Key contact strip (12 keys)', 6, [10, 4, 2, 3, 2, 1]],
    ],
  },
  {
    id: 'p-elevate5', pid: '6051', sku: 'ELEVATE5MK2', brand: 'Alesis', name: 'Elevate 5 MKII', short: 'Elevate 5 MKII',
    category: 'Powered Speaker', eng: 'AL-ENG-6051', ean: '0694318017998', msrp: 199, trade: 115, cost: 62,
    firmware: false, addedAgo: 1250, modified: [70, 'Daniel Brooks'],
    parts: [
      ['ELV5-AMP', 'Amplifier board', 21, [3, 2, 1, 1, 1, 0]],
      ['ELV5-WOOFER', '5" woofer', 14, [4, 2, 1, 1, 1, 1]],
      ['ELV5-TWEETER', 'Silk-dome tweeter', 4, [8, 4, 2, 2, 2, 1]],
    ],
  },
  {
    id: 'p-etherwave', pid: '7031', sku: 'ETHERWAVE', brand: 'Moog', name: 'Etherwave Theremin', short: 'Etherwave',
    category: 'Theremin', eng: 'MG-ENG-7031', ean: '0694318027003', eanSkip: ['AU'], msrp: 499, trade: 309, cost: 179,
    firmware: false, addedAgo: 1300, modified: [88, 'Daniel Brooks'],
    parts: [
      ['EW-PITCH-ANT', 'Pitch antenna', 12, [4, 2, 0, 0, 0, 0]],
      ['EW-VOL-ANT', 'Volume loop antenna', 10, [3, 2, 0, 0, 0, 0]],
      ['EW-OSC', 'Oscillator board', 64, [1, 1, 0, 0, 0, 0]],
    ],
  },
  {
    id: 'p-matriarch', pid: '7045', sku: 'MATRIARCH', brand: 'Moog', name: 'Matriarch', short: 'Matriarch',
    category: 'Synthesiser', eng: 'MG-ENG-7045', ean: '0694318027164', eanSkip: ['AU'], msrp: 2499, trade: 1599, cost: 911,
    addedAgo: 840, modified: [19, 'Priya Shah'],
    parts: [
      ['MAT-KEYBED-49', '49-key Fatar keybed', 140, [1, 1, 0, 0, 0, 0]],
      ['MAT-PATCHBAY', 'Patch bay board', 66, [2, 1, 0, 0, 0, 0]],
      ['MAT-FILTER', 'Ladder filter board', 88, [1, 0, 0, 0, 0, 0]],
      ['MAT-PSU', 'Power supply board', 52, [2, 1, 0, 0, 0, 0]],
    ],
  },
  {
    id: 'p-ssmicro', pid: '8002', sku: 'SSMICRODMX', brand: 'SoundSwitch', name: 'Micro DMX Interface', short: 'Micro DMX',
    category: 'Lighting', eng: 'SS-ENG-8002', ean: '0694318022350', eanSkip: ['JP'], msrp: 99, trade: 57, cost: 31,
    dnr: { USA: true, Canada: true, Europe: true, Japan: true }, addedAgo: 950, modified: [64, 'Daniel Brooks'],
    parts: [
      ['SSMD-XLR', '3-pin XLR output connector', 2, [12, 6, 2, 2, 3, 1]],
      ['SSMD-USB', 'USB interface board', 5, [0, 1, 0, 0, 1, 0]],
      ['SSMD-CASE', 'Enclosure set', 3, [6, 2, 1, 1, 1, 0]],
    ],
  },
  {
    id: 'p-atlas', pid: '3199', sku: 'PRIMEATLAS', brand: 'Denon DJ', name: 'Prime "Atlas" (codename)', short: 'Prime Atlas',
    category: 'DJ Player', eng: 'DN-ENG-3199', ean: null, msrp: 1999, trade: 1219, cost: 683,
    embargoDays: 21, addedAgo: 30, modified: [2, 'Hannah Weber'],
    parts: [
      ['ATL-JOG', 'Jog wheel assembly', 55, [4, 2, 0, 1, 1, 0]],
      ['ATL-LCD', '9" touchscreen module', 140, [2, 1, 0, 0, 1, 0]],
      ['ATL-PSU', 'Internal PSU', 60, [2, 1, 0, 0, 0, 0]],
    ],
  },
];

/** A 13-digit EAN with a valid check digit, derived from the product's main EAN for each SAP region. */
function ean13(main: string, region: number): string {
  const head = main.slice(0, 9) + String((Number(main.slice(9, 12)) + region * 211) % 1000).padStart(3, '0');
  let sum = 0;
  for (let i = 0; i < 12; i++) sum += Number(head[i]) * (i % 2 === 0 ? 1 : 3);
  return head + String((10 - (sum % 10)) % 10);
}

const AREA_DEPT: Record<FileArea, Department> = { marketing: 'Product', service: 'Service', compliance: 'Compliance' };
/** On an embargoed product, service files get their own, earlier release dates (row 57). Days from today. */
const SERVICE_EMBARGO: Partial<Record<FileKind, number>> = { 'Service manual': 7, Schematic: 14, BOM: 14 };
/** File kinds that can top a product's "most used" list. */
const LEAD_KINDS: FileKind[] = ['Service manual', 'How-to video', 'How-to document', 'Test application', 'Images', 'Sales deck', 'Spec sheet'];

function productFiles(p: ProductSeed, index: number): ProductFile[] {
  const s = p.short;
  const rows: [FileArea, FileKind, string, string][] = [
    ['service', 'Service manual', `${s} Service Manual v2.1.pdf`, '14.2 MB'],
    ['service', 'Schematic', `${s} Schematics - main board rev C.pdf`, '6.8 MB'],
    ['service', 'ECN', `ECN-07 ${s} - connector change.pdf`, '0.4 MB'],
    ['service', 'BOM', `${s} BOM.xlsx`, '0.2 MB'],
    ['service', 'How-to document', `${s} Inspection Procedure.pdf`, '1.1 MB'],
    ['service', 'Test application', `${s} Test Utility 3.4 (Win / macOS).zip`, '48 MB'],
    ['service', 'How-to video', `How to open the ${s} chassis safely.mp4`, '182 MB'],
    ['service', 'How-to document', `${s} - common faults FAQ.pdf`, '0.6 MB'],
  ];
  if (p.firmware !== false) rows.push(['service', 'How-to video', `${s} - firmware recovery mode.mp4`, '121 MB']);
  rows.push(
    ['compliance', 'Declaration of conformity', `${s} Declaration of Conformity (CE / UKCA).pdf`, '0.3 MB'],
    ['compliance', 'Test report', `${s} FCC / IC test report.pdf`, '2.4 MB'],
    ['compliance', 'Certificate', `${s} RoHS / REACH statement.pdf`, '0.2 MB'],
  );
  if (p.battery) rows.push(['compliance', 'Test report', `${s} UN38.3 battery test summary.pdf`, '0.9 MB']);
  rows.push(
    ['marketing', 'Images', `${s} hi-res product images.zip`, '86 MB'],
    ['marketing', 'Sales deck', `${s} sales deck 2026.pdf`, '12 MB'],
    ['marketing', 'Spec sheet', `${s} spec sheet.pdf`, '1.3 MB'],
  );
  const n = Number(p.pid);
  // One file per product clearly leads the "most used" list (a manual, a how-to, a test tool or sales material);
  // the rest vary between 2 and 28 opens.
  const popular = rows.map((r, i) => (LEAD_KINDS.includes(r[1]) ? i : -1)).filter((i) => i >= 0);
  const lead = popular[(n + index * 5) % popular.length];
  return rows.map(([area, kind, name, size], i) => {
    let embargoDate: string | null = null;
    if (p.embargoDays) {
      const serviceDays = SERVICE_EMBARGO[kind];
      if (area === 'service' && serviceDays) embargoDate = inDaysIso(serviceDays, 9);
      else if (area === 'marketing') embargoDate = inDaysIso(p.embargoDays);
    }
    const opens = i === lead ? 92 + (n % 41) : 2 + ((n * (i + 5) + index * 13) % 27);
    return {
      id: `${p.id}-f${String(i + 1).padStart(2, '0')}`,
      name, area, kind, size, embargoDate,
      dept: AREA_DEPT[area],
      updatedAt: p.embargoDays ? daysAgoIso(1 + ((i * 5) % 26)) : daysAgoIso(4 + ((n + i * 37) % 160)),
      opens30d: p.embargoDays ? Math.round(opens / 6) : opens,
    };
  });
}

function product(p: ProductSeed, index: number): Product {
  const eans: Partial<Record<SapRegion, string>> = {};
  const main = p.ean;
  if (main) SAP_REGIONS.forEach((r, i) => { if (!p.eanSkip?.includes(r)) eans[r] = ean13(main, i); });
  const parts: SparePart[] = p.parts.map(([sku, desc, cost, row]) => ({
    sku, desc, cost, stock: Object.fromEntries(STOCK_CENTRES.map((c, i) => [c, row[i]])),
  }));
  return {
    id: p.id, pid: p.pid, sku: p.sku, brand: p.brand, name: p.name, short: p.short, category: p.category,
    engineeringCode: p.eng,
    sapSkus: { USA: `${p.sku}-US`, CA: `${p.sku}-CA`, UK: `${p.sku}-UK`, EU: `${p.sku}-EU`, JP: `${p.sku}-JP`, AU: `${p.sku}-AU` },
    eans,
    dnr: {
      USA: !!p.dnr?.USA, Canada: !!p.dnr?.Canada, Europe: !!p.dnr?.Europe, Japan: !!p.dnr?.Japan, Australia: !!p.dnr?.Australia,
    },
    embargoDate: p.embargoDays ? inDaysIso(p.embargoDays) : null,
    recall: p.recall ? { title: p.recall.title, text: p.recall.text, since: daysAgoIso(p.recall.sinceAgo) } : null,
    eol: !!p.eol,
    sap: { cost: p.cost, tradePrice: p.trade, msrp: p.msrp, currency: 'USD', lastSync: hoursAgoIso(2 + (index % 5)) },
    parts,
    files: productFiles(p, index),
    dateAdded: daysAgoIso(p.addedAgo),
    lastModified: { at: daysAgoIso(p.modified[0]), by: p.modified[1] },
  };
}

// ------------------------------------------------------------------ RMAs

interface Ctx { products: Product[]; orgs: Organisation[]; users: User[]; proforma: ProformaContact[]; centres: ServiceCentre[] }

interface NoteSeed { days: number; hour: number; by: string; text: string; visibility: Note['visibility'] }
interface ActSeed { days: number; hour: number; who: string; type: ActivityItem['type']; text: string; visibility: ActivityItem['visibility'] }

interface RmaSeed {
  id: string;
  reqNo: string;
  rmaNo?: string;
  status: StatusKey;
  /** Internal service job (row 36): no organisation, no proof of purchase, no Freshdesk ticket. */
  internal?: { raisedById: string; centreId: string; label: string; customerRef: string; reason: string };
  orgId?: string;
  proformaId?: string;
  storeIdx?: number;
  productId: string;
  serial?: string;
  builtMonthsAgo?: number;
  /** Days ago the request was raised; `hour` overrides the hour of day. */
  ago: number;
  hour?: number;
  /** Days ago the customer bought it; null = no purchase date given. */
  purchaseAgo?: number | null;
  /** Proof-of-purchase file name; undefined = POP-<request>.pdf, null = none attached. */
  pop?: string | null;
  via?: Rma['raisedVia'];
  ticketNo?: string;
  customerRef?: string;
  customerName?: string;
  fault: string;
  condition?: Condition;
  conditionComment?: string;
  soldAs?: Rma['soldAs'];
  accessories?: string[];
  media?: string[];
  /** Work order the partner asked for (input of the automatic checks); `workOrder` is the one on the record now. */
  requested?: WorkOrder;
  workOrder?: WorkOrder;
  notes?: string;
  warranty?: Warranty;
  /** CX agent who approved or declined a request the checks queued. Default: Olivia (Americas) or Tom (Europe). */
  agentId?: string;
  approvedAgo?: number;
  declineReason?: string;
  receivedAgo?: number;
  location?: string;
  techId?: string;
  assignedAgo?: number;
  startedAgo?: number;
  /** Repair clock running now, started this many minutes ago. */
  runningMins?: number;
  repairSeconds?: number;
  /** Day of the move to Isolation, Estimate Sent or Awaiting Customer. */
  isoAgo?: number;
  statusText?: string;
  completedAgo?: number;
  service?: Partial<Rma['service']>;
  engineerMedia?: Rma['engineerMedia'];
  /** Goods-in check result where it differs from the request. */
  check?: {
    serial?: string; condition?: Condition; conditionComment?: string; accessories?: string[];
    discrepancies: string[]; reviewedById?: string; reviewedAgo?: number;
  };
  handoff?: { type: 'Replacement' | 'Credit'; reason: string; processedById?: string; processedAgo?: number; sapOrder?: string };
  thread?: NoteSeed[];
  extra?: ActSeed[];
  followBy?: string[];
}

/** Who raises a partner organisation's requests in the demo. */
const PARTNER_USER: Record<string, string> = {
  'ACC-1001': 'u-ret', 'ACC-1002': 'u-ret2', 'ACC-1003': 'u-ret4', 'ACC-1004': 'u-ret3', 'ACC-1005': 'u-ret5',
};
/** Who scans parcels in at each centre. */
const GOODS_IN: Record<string, string> = { 'US-RNO': 'u-gi', 'UK-ASV': 'u-gi2', 'BNL-3P': 'u-tech5' };

const STATUS_TEXT: Partial<Record<StatusKey, string>> = {
  ISO_SPARES: 'In Isolation - Awaiting Spares',
  ISO_INFO: 'In Isolation - Awaiting Information',
  ESTIMATE: 'Estimate Sent',
  AWAIT_CUST: 'Awaiting Customer',
};
const STATUS_EMAIL: Partial<Record<StatusKey, string>> = {
  ISO_SPARES: 'Awaiting parts', ISO_INFO: 'Information needed', ESTIMATE: 'Cost estimate', AWAIT_CUST: 'Your decision needed',
};

function tracking(courier: string, idx: number): string {
  const n = (idx + 1) * 7919;
  if (courier === 'UPS') return `1Z8V62A0${String(31415926 + n).slice(-8)}`;
  if (courier === 'DPD') return `1550${String(2840000000 + n).slice(-10)}`;
  if (courier === 'PostNL') return `3SINMU${String(4100000 + n).slice(-7)}NL`;
  return `TRK${100000 + n}`;
}

const partList = (list: { sku: string; qty: number }[]) => list.map((p) => `${p.sku} x${p.qty}`).join(', ');

function buildRma(s: RmaSeed, idx: number, ctx: Ctx): Rma {
  const person = (id: string) => must(ctx.users.find((u) => u.id === id), `user ${id}`);
  const name = (id: string) => person(id).name;
  const product = must(ctx.products.find((p) => p.id === s.productId), `product ${s.productId}`);
  const org = s.orgId ? must(ctx.orgs.find((o) => o.id === s.orgId), `organisation ${s.orgId}`) : null;
  const pf = s.proformaId ? must(ctx.proforma.find((c) => c.id === s.proformaId), `PROFORMA contact ${s.proformaId}`) : null;
  const internal = s.internal ?? null;
  const centreId = internal ? internal.centreId : centreForCountry(pf?.country ?? org?.country ?? 'US');
  const centre = must(ctx.centres.find((c) => c.id === centreId), `centre ${centreId}`);
  const country = internal ? centre.country : pf?.country ?? org?.country ?? 'US';
  const store = org?.stores[s.storeIdx ?? 0] ?? null;

  const createdHour = s.hour ?? 9 + (s.ago % 6);
  const createdAt = at(s.ago, createdHour);
  const serial = s.serial
    ?? makeSerial(product.pid, s.builtMonthsAgo ?? Math.ceil((s.purchaseAgo ?? 240) / 30) + 3, 1000 + (((idx + 3) * 7919) % 89000));
  const raisedById = internal ? internal.raisedById : org ? PARTNER_USER[org.id] ?? 'u-cx' : 'u-cx';
  const raisedBy = name(raisedById);
  const raisedVia: Rma['raisedVia'] = internal ? 'internal' : pf ? 'agent' : s.via ?? 'portal';
  const popFile = internal ? null : s.pop === undefined ? `POP-${s.reqNo}.pdf` : s.pop;
  const popCheck = popFile ? { ...checkPop(popFile), checkedAt: createdAt } : null;
  const condition: Condition = s.condition ?? 'Slightly Used';
  const accessories = s.accessories ?? ['PSU / power cable', 'USB cable'];
  const requested: WorkOrder = s.requested ?? s.workOrder ?? 'Repair';

  // The automatic checks (row 38) as they ran on the day the request came in: the purchase date is moved forward by
  // the request's age, so a unit that was in warranty then still shows as in warranty.
  const autoDecision = internal ? null : evaluateRequest({
    org, proforma: !!pf, country, serial, productId: product.id,
    purchaseDate: s.purchaseAgo == null ? null : daysAgoIso(Math.max(1, s.purchaseAgo - s.ago), 12),
    popFile, popCheck, workOrder: requested, condition,
  }, ctx.products);

  const pending = s.status === 'PENDING';
  const declined = s.status === 'DECLINED';
  const auto = !!autoDecision?.approved;
  const agentId = s.agentId ?? (country === 'US' ? 'u-cx' : 'u-cx2');
  const decidedAgo = s.approvedAgo ?? Math.max(0, s.ago - 1);
  const decidedAt = at(decidedAgo, decidedAgo === s.ago ? createdHour + 2 : 11);
  const issued = !internal && !pending && !declined;
  const approvedAt = issued ? (auto ? createdAt : decidedAt) : null;
  const approvedBy = issued ? (auto ? 'Portal (auto-approved)' : name(agentId)) : null;
  const rmaNo = internal ? s.reqNo : issued ? must(s.rmaNo, `RMA number of ${s.id}`) : null;

  const dateReceived = internal ? createdAt : s.receivedAgo !== undefined ? at(s.receivedAgo, 10) : null;
  const receivedBy = dateReceived ? name(internal ? internal.raisedById : GOODS_IN[centre.id] ?? 'u-gi') : null;
  const techName = s.techId ? name(s.techId) : null;
  const dateAssigned = s.assignedAgo !== undefined && techName ? at(s.assignedAgo, 13) : null;
  const dateCompleted = s.completedAgo !== undefined ? at(s.completedAgo, 16) : null;
  const isoAt = s.isoAgo !== undefined ? at(s.isoAgo, 15) : null;
  const repairStartedAt = s.runningMins ? minutesAgoIso(s.runningMins) : null;
  const service: Rma['service'] = {
    partsUsed: [], partsNeeded: [], labourMins: 0, faultCategories: [], estimate: null, externalNotes: '', internalNotes: '',
    ...s.service,
  };

  const check = s.check;
  const received: Rma['received'] = !internal && dateReceived && receivedBy ? {
    serial: check?.serial ?? serial,
    productId: product.id,
    condition: check?.condition ?? condition,
    conditionComment: check?.conditionComment ?? 'Matches the request.',
    accessories: check?.accessories ?? accessories,
    photos: [`${rmaNo} goods-in 1.jpg`, `${rmaNo} goods-in 2.jpg`],
    discrepancies: check?.discrepancies ?? [],
    reviewed: !!check?.reviewedById,
    ...(check?.reviewedById ? { reviewedBy: name(check.reviewedById) } : {}),
    at: dateReceived,
    by: receivedBy,
  } : null;

  const labelled = !!org?.labelEligible && issued;
  const courierLabel = labelled ? `${centre.courier} label ${rmaNo}.pdf` : null;
  const trackingNo = labelled ? tracking(centre.courier, idx) : null;

  const handoff: Rma['handoff'] = s.handoff && dateCompleted && techName ? {
    type: s.handoff.type,
    reason: s.handoff.reason,
    at: dateCompleted,
    by: techName,
    processed: !!s.handoff.processedById,
    ...(s.handoff.processedById
      ? { processedBy: name(s.handoff.processedById), processedAt: at(s.handoff.processedAgo ?? 0, 11) }
      : {}),
    ...(s.handoff.sapOrder ? { sapOrder: s.handoff.sapOrder } : {}),
  } : null;

  const notesThread: Note[] = (s.thread ?? []).map((n, i) => {
    const u = person(n.by);
    return { id: `${s.id}-n${i + 1}`, at: at(n.days, n.hour), who: u.name, role: u.role, text: n.text, visibility: n.visibility };
  });

  // ---- the story of the record
  const activity: ActivityItem[] = [];
  const log = (when: string, who: string, type: ActivityItem['type'], text: string, visibility: ActivityItem['visibility'] = 'public') => {
    activity.push({ at: when, who, type, text, visibility });
  };

  if (internal) {
    log(createdAt, raisedBy, 'created', `Internal job ${s.reqNo} opened at ${centre.name}: ${internal.reason}`, 'internal');
  } else {
    const via = raisedVia === 'agent' ? 'the agent console (PROFORMA contact)' : raisedVia === 'bulk' ? 'a bulk CSV upload' : 'the partner portal';
    log(createdAt, raisedBy, 'created', `Request ${s.reqNo} raised via ${via}`);
    if (popFile && popCheck) {
      log(createdAt, 'Azure AI document check', 'ai',
        `Proof of purchase ${popFile} checked: ${popCheck.verdict} (${Math.round(popCheck.confidence * 100)}% confidence)`, 'internal');
    }
    if (s.ticketNo) log(createdAt, 'Freshdesk', 'freshdesk', `Ticket #${s.ticketNo} created and linked to ${s.reqNo}`, 'internal');
    if (autoDecision && !autoDecision.approved) {
      log(createdAt, 'Portal rules', 'status', `Sent to Pending Approval: ${autoDecision.reasons.join('; ')}`, 'internal');
    }
    if (declined) {
      const agent = name(agentId);
      log(decidedAt, agent, 'status', `Declined by ${agent}: ${s.declineReason ?? 'see note'}`);
      log(decidedAt, 'Portal', 'email', '"Request declined" email sent with the reason');
      if (s.ticketNo) log(decidedAt, 'Freshdesk', 'freshdesk', `Public note posted on ticket #${s.ticketNo}`, 'internal');
    }
    if (approvedAt && approvedBy && rmaNo) {
      log(approvedAt, approvedBy, 'status', auto ? `Approved automatically (all checks passed); ${rmaNo} issued` : `Approved by ${approvedBy}; ${rmaNo} issued`);
      log(approvedAt, 'Portal', 'doc', `RMA PDF generated${courierLabel ? ` with a prepaid ${centre.courier} label` : ''}`);
      log(approvedAt, 'Portal', 'email', `"RMA Approved" email sent to ${pf ? pf.email : org ? org.email : ''}`);
      if (s.ticketNo) log(approvedAt, 'Freshdesk', 'freshdesk', `Ticket #${s.ticketNo} updated with ${rmaNo}; status Awaiting Delivery`, 'internal');
    }
  }
  (s.extra ?? []).forEach((e) => log(at(e.days, e.hour), e.who, e.type, e.text, e.visibility));

  if (received && dateReceived && receivedBy) {
    log(dateReceived, receivedBy, 'goodsin', `Scanned in at ${centre.name}; status Received`);
    if (received.discrepancies.length) {
      log(dateReceived, receivedBy, 'goodsin', `Mismatch flagged to CX: ${received.discrepancies.join('; ')}`, 'internal');
    } else {
      log(dateReceived, receivedBy, 'goodsin', 'Goods-in check: serial, product, condition and accessories match the request', 'internal');
    }
    if (check?.reviewedById) {
      log(at(check.reviewedAgo ?? s.receivedAgo ?? 0, 12), name(check.reviewedById), 'edit', 'Goods-in mismatch reviewed and accepted; record updated', 'internal');
    }
    if (s.ticketNo) log(dateReceived, 'Freshdesk', 'freshdesk', 'Public note: unit received at the service centre', 'internal');
  }
  if (s.location && dateReceived) {
    const by = receivedBy ?? raisedBy;
    if (dateAssigned && techName) log(dateAssigned, by, 'status', `Booked to location ${s.location}; assigned to ${techName}`, 'internal');
    else log(dateReceived, by, 'status', `Booked to location ${s.location}; waiting for a technician`, 'internal');
  }
  if (s.startedAgo !== undefined && techName) {
    log(at(s.startedAgo, 14), techName, 'service', 'Job started; status With Technician, repair clock running');
  }
  if (repairStartedAt && techName && s.startedAgo) log(repairStartedAt, techName, 'service', 'Repair clock restarted', 'internal');
  if (service.partsUsed.length && techName) {
    log(dateCompleted ?? isoAt ?? at(s.startedAgo ?? 0, 15), techName, 'service', `Parts used: ${partList(service.partsUsed)}`, 'internal');
  }
  const statusText = s.statusText ?? STATUS_TEXT[s.status];
  if (isoAt && techName && statusText) {
    log(isoAt, techName, 'status', statusText);
    const email = STATUS_EMAIL[s.status];
    if (email && !internal) log(isoAt, 'Portal', 'email', `"${email}" email sent to the partner`);
  }
  if (s.status === 'COMPLETE' && dateCompleted && techName) {
    if (handoff) {
      log(dateCompleted, techName, 'outcome', `Repair not possible: work order switched to ${handoff.type === 'Replacement' ? 'Replace' : 'Credit'}. ${handoff.reason}`);
      log(dateCompleted, 'Portal', 'status', `Hand-off to CX: ${handoff.type.toLowerCase()} to process`, 'internal');
    } else {
      const faults = service.faultCategories.length ? ` (${service.faultCategories.join(', ')})` : '';
      log(dateCompleted, techName, 'outcome', `Repair complete${faults}; repair clock stopped`);
    }
    log(dateCompleted, techName, 'status', 'Status Complete; Date Completed stamped');
    log(dateCompleted, 'Portal', 'email', '"RMA complete" email sent');
    if (s.ticketNo) log(dateCompleted, 'Freshdesk', 'freshdesk', 'Public note: RMA complete, customer notified', 'internal');
    if (handoff?.processed && handoff.processedAt) {
      log(handoff.processedAt, handoff.processedBy ?? 'CX', 'outcome', `${handoff.type} processed`);
      if (handoff.sapOrder) {
        log(handoff.processedAt, 'SAP Business One', 'sap', `Sales order ${handoff.sapOrder} created for the ${handoff.type.toLowerCase()} (Phase 2)`, 'internal');
      }
    }
  }
  notesThread.forEach((n) => log(n.at, n.who, 'note',
    n.visibility === 'public' ? 'Public note added and posted to the Freshdesk ticket' : 'Internal note added', n.visibility));
  activity.sort((a, b) => a.at.localeCompare(b.at));

  const address = internal ? centre.address : pf ? pf.address : store ? store.address : org ? org.billing : '';
  return {
    id: s.id,
    kind: internal ? 'internal' : 'customer',
    reqNo: s.reqNo,
    rmaNo,
    status: s.status,
    createdAt,
    lastUpdated: activity.length ? activity[activity.length - 1].at : createdAt,
    raisedVia,
    raisedBy,
    raisedById,
    orgId: org ? org.id : null,
    orgName: internal ? internal.label : pf ? 'PROFORMA' : org ? org.name : '',
    proformaId: pf ? pf.id : null,
    storeId: store ? store.id : null,
    customerRef: internal ? internal.customerRef : s.customerRef ?? '',
    customerName: internal ? internal.label : pf ? pf.name : s.customerName ?? 'Store stock',
    customerAddress: address,
    returnAddress: address,
    phone: internal ? '' : pf ? pf.phone : org ? org.phone : '',
    email: internal ? 'service-ops@inmusic.example' : pf ? pf.email : org ? org.email : '',
    country,
    ticketNo: internal ? null : s.ticketNo ?? null,
    serial,
    productId: product.id,
    productName: product.name,
    brand: product.brand,
    purchaseDate: s.purchaseAgo == null ? null : daysAgoIso(s.purchaseAgo, 12),
    popFile,
    popCheck,
    faultDescription: s.fault,
    condition,
    conditionComment: s.conditionComment ?? (condition === 'Like New' ? '' : 'Normal wear, light scuffs on the top panel.'),
    soldAs: s.soldAs ?? 'New',
    accessories,
    media: s.media ?? [],
    workOrder: s.workOrder ?? requested,
    notes: s.notes ?? '',
    serviceCentreId: centre.id,
    warranty: s.warranty ?? autoDecision?.warranty ?? 'Warranty',
    autoDecision,
    declineReason: declined ? s.declineReason ?? 'Other (see note)' : null,
    approvedAt,
    approvedBy,
    dateReceived,
    receivedBy,
    received,
    location: s.location ?? null,
    techId: s.techId ?? null,
    dateAssigned,
    repairStartedAt,
    repairSeconds: s.repairSeconds ?? 0,
    dateCompleted,
    service,
    engineerMedia: s.engineerMedia ?? [],
    handoff,
    courierLabel,
    trackingNo,
    notesThread,
    activity,
    followBy: s.followBy ?? [],
  };
}

function buildRmas(ctx: Ctx): Rma[] {
  // One MPC Live II comes back three times (the history view), and one Matriarch is requested twice (a duplicate).
  const REPEAT = makeSerial('2670', 26, 4417);
  const MATRIARCH = makeSerial('7045', 16, 2290);
  const RANE_REQUESTED = makeSerial('4100', 7, 3312);
  const RANE_RECEIVED = makeSerial('4100', 19, 7781);

  const seeds: RmaSeed[] = [
    // ---------------------------------------------------------------- older history (COMPLETE)
    {
      id: 'r21', reqNo: 'REQ-19842', rmaNo: 'RMA-US-103977', status: 'COMPLETE', orgId: 'ACC-1001', productId: 'p-mpclive2', serial: REPEAT,
      ago: 190, purchaseAgo: 300, ticketNo: '44310', customerRef: 'HMS-7710', fault: 'USB connection drops every few minutes; the computer loses the controller.',
      receivedAgo: 185, location: 'A-01', techId: 'u-tech', assignedAgo: 185, startedAgo: 184, completedAgo: 183, repairSeconds: 2900,
      service: { labourMins: 45, faultCategories: ['USB / connectivity'], externalNotes: 'USB-B socket re-soldered and strain relief fitted. Tested for 2 hours without a drop-out.' },
    },
    {
      id: 'r42', reqNo: 'REQ-20288', rmaNo: 'RMA-EU-306092', status: 'COMPLETE', orgId: 'ACC-1004', productId: 'p-mpclive2',
      ago: 92, purchaseAgo: 250, ticketNo: '46980', customerRef: 'MH-3188', customerName: 'Sanne Visser',
      fault: 'Touchscreen shows vertical lines and ignores touches on the right half.',
      receivedAgo: 88, location: 'W-02', techId: 'u-tech5', assignedAgo: 88, startedAgo: 87, completedAgo: 84, repairSeconds: 6900,
      service: { partsUsed: [{ sku: 'MPCL2-LCD', qty: 1 }], labourMins: 110, faultCategories: ['Display / screen'], externalNotes: 'Touchscreen module replaced and calibrated. Full function test passed.' },
    },
    {
      id: 'r45', reqNo: 'REQ-20301', rmaNo: 'RMA-US-104402', status: 'COMPLETE', orgId: 'ACC-1005', productId: 'p-air192',
      ago: 88, purchaseAgo: 200, ticketNo: '47055', customerRef: 'GCM-0412', customerName: 'Store stock',
      fault: 'Loud hiss on input 1 that gets worse above half gain.',
      receivedAgo: 84, location: 'B-01', techId: 'u-tech2', assignedAgo: 84, startedAgo: 83, completedAgo: 80, repairSeconds: 2900,
      service: {
        partsUsed: [{ sku: 'AIR6-PREAMP', qty: 1 }], labourMins: 45, faultCategories: ['Audio output'],
        externalNotes: 'Pre-amp board replaced. Noise floor back to specification.',
        internalNotes: 'Repair cost is over half the trade price - consider a credit next time for this model.',
      },
    },
    {
      id: 'r38', reqNo: 'REQ-20315', rmaNo: 'RMA-US-104418', status: 'COMPLETE', orgId: 'ACC-1003', productId: 'p-prime4p',
      ago: 84, purchaseAgo: 260, ticketNo: '47121', customerRef: 'BS-1102', customerName: 'Andre Watkins',
      fault: 'Main touchscreen stays black; the decks still output audio.',
      receivedAgo: 79, location: 'A-02', techId: 'u-tech', assignedAgo: 79, startedAgo: 78, completedAgo: 75, repairSeconds: 7500,
      service: { partsUsed: [{ sku: 'P4P-LCD-10', qty: 1 }], labourMins: 120, faultCategories: ['Display / screen'], externalNotes: 'Touchscreen module replaced. Firmware updated to the latest release.' },
    },
    {
      id: 'r40', reqNo: 'REQ-20334', rmaNo: 'RMA-UK-208741', status: 'COMPLETE', orgId: 'ACC-1002', productId: 'p-ranone', via: 'bulk',
      ago: 74, purchaseAgo: 400, ticketNo: '47263', customerRef: 'SW-54710', customerName: 'Store stock',
      fault: 'Right platter slows down under light pressure.',
      receivedAgo: 70, location: 'R-01', techId: 'u-tech4', assignedAgo: 70, startedAgo: 69, completedAgo: 66, repairSeconds: 5100,
      service: { partsUsed: [{ sku: 'R1-PLATTER-MOTOR', qty: 1 }], labourMins: 80, faultCategories: ['Jog wheel / platter'], externalNotes: 'Platter motor replaced; torque and speed calibrated.' },
    },
    {
      id: 'r39', reqNo: 'REQ-20342', rmaNo: 'RMA-US-104451', status: 'COMPLETE', orgId: 'ACC-1003', productId: 'p-elevate5',
      ago: 66, purchaseAgo: 150, ticketNo: '47340', customerRef: 'BS-1131', customerName: 'Store stock',
      fault: 'Left speaker cuts out at moderate volume; the power LED flickers.',
      receivedAgo: 62, location: 'B-02', techId: 'u-tech2', assignedAgo: 62, startedAgo: 61, completedAgo: 58, repairSeconds: 4800,
      service: {
        partsUsed: [{ sku: 'ELV5-AMP', qty: 1 }, { sku: 'ELV5-TWEETER', qty: 1 }], labourMins: 75, faultCategories: ['Audio output', 'Power / PSU'],
        externalNotes: 'Amplifier board and tweeter replaced. Speaker pair tested at full volume for 30 minutes.',
      },
    },
    {
      id: 'r44', reqNo: 'REQ-20349', rmaNo: 'RMA-US-104463', status: 'COMPLETE', proformaId: 'PF-0001', productId: 'p-mpclive2',
      ago: 62, purchaseAgo: 380, ticketNo: '47398', customerRef: 'TOUR-2026-01', fault: 'Unit shuts down on mains power after 10 minutes; works on battery.',
      accessories: ['PSU / power cable', 'Case'],
      receivedAgo: 59, location: 'A-01', techId: 'u-tech', assignedAgo: 59, startedAgo: 59, completedAgo: 55, repairSeconds: 4400,
      service: { partsUsed: [{ sku: 'MPCL2-PSU', qty: 1 }], labourMins: 70, faultCategories: ['Power / PSU'], externalNotes: 'Internal PSU board replaced. 4-hour soak test passed.' },
      thread: [{ days: 61, hour: 12, by: 'u-cx', text: 'Artist on tour - priority turnaround agreed with Artist Relations.', visibility: 'internal' }],
    },
    {
      id: 'r41', reqNo: 'REQ-20353', rmaNo: 'RMA-UK-208768', status: 'COMPLETE', orgId: 'ACC-1002', storeIdx: 1, productId: 'p-mpcone',
      ago: 57, purchaseAgo: 210, ticketNo: '47450', customerRef: 'SW-L-2203', customerName: 'Owen Price',
      fault: 'Unit freezes on the boot logo after a firmware update.',
      receivedAgo: 53, location: 'R-02', techId: 'u-tech4', assignedAgo: 53, startedAgo: 52, completedAgo: 48, repairSeconds: 7000,
      service: {
        partsUsed: [{ sku: 'MPC1P-MAIN', qty: 1 }], labourMins: 110, faultCategories: ['No boot / firmware'],
        externalNotes: 'Firmware recovery failed (storage fault). Main board replaced and the latest firmware loaded.',
        internalNotes: 'Repair cost is above the 45% limit; agreed with Priya Shah because the unit is in warranty.',
      },
    },
    {
      id: 'r43', reqNo: 'REQ-20357', rmaNo: 'RMA-EU-306108', status: 'COMPLETE', orgId: 'ACC-1004', productId: 'p-recital',
      ago: 48, purchaseAgo: 300, ticketNo: '47566', customerRef: 'MH-3241', customerName: 'Daan Mulder',
      fault: 'Several keys in the middle octaves only play at full velocity.',
      receivedAgo: 44, location: 'W-01', techId: 'u-tech3p', assignedAgo: 44, startedAgo: 43, completedAgo: 39, repairSeconds: 9300,
      service: { partsUsed: [{ sku: 'RCP-KEYBED-88', qty: 1 }], labourMins: 150, faultCategories: ['Pads / keys / faders'], externalNotes: 'Keybed replaced and velocity curve calibrated.' },
    },
    {
      id: 'r16', reqNo: 'REQ-20360', rmaNo: 'RMA-UK-208790', status: 'COMPLETE', orgId: 'ACC-1002', productId: 'p-mpclive2',
      ago: 45, purchaseAgo: 200, ticketNo: '47610', customerRef: 'SW-54980', customerName: 'Store stock',
      fault: 'Battery does not charge; the battery icon stays empty.',
      receivedAgo: 40, location: 'R-01', techId: 'u-tech4', assignedAgo: 39, startedAgo: 38, completedAgo: 36, repairSeconds: 3500,
      service: { partsUsed: [{ sku: 'MPCL2-BAT', qty: 1 }], labourMins: 55, faultCategories: ['Power / PSU'], externalNotes: 'Battery pack replaced; charge cycle tested.' },
    },
    {
      id: 'r01', reqNo: 'REQ-20381', rmaNo: 'RMA-US-104511', status: 'COMPLETE', orgId: 'ACC-1001', productId: 'p-mpclive2', serial: REPEAT,
      ago: 41, purchaseAgo: 300, ticketNo: '47702', customerRef: 'HMS-8812', customerName: 'Store stock',
      fault: 'Pads 3 and 7 do not respond at any velocity.',
      receivedAgo: 35, location: 'A-02', techId: 'u-tech', assignedAgo: 34, startedAgo: 33, completedAgo: 31, repairSeconds: 5600,
      service: { partsUsed: [{ sku: 'MPCL2-PAD-ASSY', qty: 1 }], labourMins: 90, faultCategories: ['Pads / keys / faders'], externalNotes: 'Pad assembly replaced; all pads calibrated and tested.' },
      engineerMedia: [{ name: 'Pad test after repair.mp4', kind: 'video' }],
    },
    {
      id: 'r02', reqNo: 'REQ-20397', rmaNo: 'RMA-US-104538', status: 'COMPLETE', orgId: 'ACC-1001', productId: 'p-mtxprofx',
      ago: 30, purchaseAgo: 120, ticketNo: '47851', customerRef: 'HMS-8840', customerName: 'Store stock',
      fault: 'Right jog wheel slips and has no touch detection.', requested: 'Repair', workOrder: 'Replace',
      receivedAgo: 25, location: 'B-01', techId: 'u-tech2', assignedAgo: 24, startedAgo: 23, completedAgo: 22, repairSeconds: 1500,
      service: { labourMins: 25, faultCategories: ['Jog wheel / platter'], externalNotes: 'Fault confirmed. This product is Do Not Repair in the USA - a replacement was issued.' },
      handoff: { type: 'Replacement', reason: 'Do Not Repair in the USA; jog wheel touch fault confirmed.', processedById: 'u-cx', processedAgo: 21, sapOrder: 'SO-7731042' },
    },
    {
      id: 'r19', reqNo: 'REQ-20402', rmaNo: 'RMA-EU-306121', status: 'COMPLETE', orgId: 'ACC-1004', productId: 'p-mpcone',
      ago: 28, purchaseAgo: 160, ticketNo: '47884', customerRef: 'MH-3270', customerName: 'Store stock',
      fault: 'Data encoder skips values and sometimes scrolls the wrong way.',
      receivedAgo: 24, location: 'W-01', techId: 'u-tech3p', assignedAgo: 23, startedAgo: 22, completedAgo: 20, repairSeconds: 2300,
      service: { partsUsed: [{ sku: 'MPC1P-ENC', qty: 1 }], labourMins: 35, faultCategories: ['Encoder / pots'], externalNotes: 'Data encoder replaced and tested.' },
    },

    // ---------------------------------------------------------------- open work
    {
      id: 'r09', reqNo: 'REQ-20405', rmaNo: 'RMA-US-104541', status: 'ISO_SPARES', orgId: 'ACC-1001', productId: 'p-sc6000',
      ago: 26, purchaseAgo: 240, ticketNo: '47930', customerRef: 'HMS-8851', customerName: 'Carla Jimenez',
      fault: 'Jog wheel stops responding mid-set; the jog display shows no touch.',
      receivedAgo: 22, location: 'ISO-RACK', techId: 'u-tech', assignedAgo: 21, startedAgo: 20, isoAgo: 18, repairSeconds: 2700,
      statusText: 'In Isolation - Awaiting Spares: jog wheel assembly SC6K-JOG is out of stock at Reno',
      service: {
        partsUsed: [{ sku: 'SC6K-JOG-RIB', qty: 1 }], partsNeeded: [{ sku: 'SC6K-JOG', qty: 1 }], labourMins: 40, faultCategories: ['Jog wheel / platter'],
        internalNotes: 'Recall ECN-3022-14 applied (ribbon cable). The jog wheel assembly is worn as well - out of stock at Reno.',
      },
      engineerMedia: [{ name: 'Jog ribbon cable before ECN.jpg', kind: 'photo' }],
      thread: [
        { days: 18, hour: 16, by: 'u-tech', text: 'Recall fix done. Waiting for the jog wheel assembly; ETA about 10 days.', visibility: 'internal' },
        { days: 17, hour: 10, by: 'u-cx', text: 'A replacement part is on order. We will update you as soon as it arrives.', visibility: 'public' },
      ],
    },
    {
      id: 'r08', reqNo: 'REQ-20412', rmaNo: 'RMA-US-104549', status: 'ESTIMATE', orgId: 'ACC-1001', productId: 'p-air192',
      ago: 20, purchaseAgo: 520, ticketNo: '47990', customerRef: 'HMS-8866', customerName: 'Priscilla Moore',
      fault: 'No audio on outputs 3/4; outputs 1/2 work.', requested: 'Repair', workOrder: 'Estimate', warranty: 'Cost Estimate',
      receivedAgo: 16, location: 'B-02', techId: 'u-tech', assignedAgo: 15, startedAgo: 14, isoAgo: 12, repairSeconds: 2400,
      statusText: 'Estimate Sent: 114 USD (parts 29, labour 60, return shipping 25)',
      service: {
        partsNeeded: [{ sku: 'AIR6-OPAMP', qty: 1 }], faultCategories: ['Audio output'],
        estimate: { parts: 29, labour: 60, shipping: 25, currency: 'USD' },
        externalNotes: 'The output stage op-amp has failed. Cost estimate sent: 114 USD in total.',
      },
      extra: [{ days: 19, hour: 11, who: 'Olivia Bennett', type: 'edit', text: 'Warranty set to Cost Estimate; work order changed from Repair to Estimate', visibility: 'internal' }],
      thread: [
        { days: 12, hour: 16, by: 'u-cx', text: 'Estimate sent: parts 29 USD, labour 60 USD, return shipping 25 USD. Please reply to approve or decline.', visibility: 'public' },
        { days: 11, hour: 15, by: 'u-ret', text: 'Customer asks whether the estimate includes return shipping.', visibility: 'public' },
        { days: 11, hour: 16, by: 'u-cx', text: 'Yes - return shipping is included in the 114 USD total.', visibility: 'public' },
      ],
    },
    {
      id: 'r46', reqNo: 'REQ-20414', rmaNo: 'RMA-UK-208801', status: 'COMPLETE', orgId: 'ACC-1002', productId: 'p-etherwave',
      ago: 19, purchaseAgo: 100, ticketNo: '48004', customerRef: 'SW-55021', customerName: 'Imogen Hart',
      fault: 'Pitch drifts after warm-up and the pitch antenna is loose in its mount.',
      receivedAgo: 16, location: 'R-03', techId: 'u-tech4', assignedAgo: 15, startedAgo: 14, completedAgo: 12, repairSeconds: 2600,
      service: { partsUsed: [{ sku: 'EW-PITCH-ANT', qty: 1 }], labourMins: 40, faultCategories: ['Audio output'], externalNotes: 'Pitch antenna and mount replaced; oscillator re-tuned.' },
    },
    {
      id: 'r24', reqNo: 'REQ-20417', rmaNo: 'RMA-US-104552', status: 'AWAIT_CUST', orgId: 'ACC-1001', productId: 'p-ssmicro',
      ago: 16, purchaseAgo: 140, ticketNo: '48015', customerRef: 'HMS-8879', customerName: 'Store stock',
      fault: 'No DMX output; the lights do not react although SoundSwitch sees the interface.', accessories: ['USB cable'],
      receivedAgo: 11, location: 'B-01', techId: 'u-tech', assignedAgo: 10, startedAgo: 9, isoAgo: 5, repairSeconds: 900,
      statusText: 'Awaiting Customer: the store is asked to choose a replacement or a credit (Do Not Repair product)',
      service: {
        labourMins: 15, faultCategories: ['USB / connectivity'],
        externalNotes: 'Fault confirmed: no DMX signal on the XLR output. This product is Do Not Repair - please choose a replacement or a credit.',
      },
      followBy: ['u-cx'],
      thread: [
        { days: 5, hour: 16, by: 'u-tech', text: 'Fault confirmed on the bench. Micro DMX is Do Not Repair, so it cannot be repaired - replacement or credit?', visibility: 'public' },
        { days: 4, hour: 10, by: 'u-ret', text: 'Checking with the store manager. A replacement is probably best for us.', visibility: 'public' },
        { days: 4, hour: 11, by: 'u-cx', text: 'Following this one - replacement stock confirmed at Reno if the store agrees.', visibility: 'internal' },
      ],
    },
    {
      id: 'r03', reqNo: 'REQ-20418', rmaNo: 'RMA-US-104555', status: 'WITH_TECH', orgId: 'ACC-1001', storeIdx: 1, productId: 'p-prime4p',
      ago: 14, purchaseAgo: 200, ticketNo: '48019', customerRef: 'HMS-B-2290', customerName: 'Ryan Castillo',
      fault: 'Left deck screen flickers after 20 minutes of use.', media: ['flicker-left-deck.mp4'],
      receivedAgo: 9, location: 'A-01', techId: 'u-tech', assignedAgo: 8, startedAgo: 1, runningMins: 47, repairSeconds: 3600,
      service: { faultCategories: ['Display / screen'], internalNotes: 'Flicker reproduced after warm-up. Suspect the LCD flex cable.' },
      engineerMedia: [{ name: 'Bench test - flicker.mp4', kind: 'video' }, { name: 'LCD flex connector.jpg', kind: 'photo' }],
    },
    {
      id: 'r47', reqNo: 'REQ-20420', rmaNo: 'RMA-UK-208806', status: 'ISO_INFO', orgId: 'ACC-1002', productId: 'p-mtxprofx',
      ago: 13, purchaseAgo: 90, ticketNo: '48031', customerRef: 'SW-55077', customerName: 'Callum Reed',
      fault: 'Controller is not recognised by the DJ software on the customer laptop.',
      receivedAgo: 9, location: 'ISO-1', techId: 'u-tech4', assignedAgo: 8, startedAgo: 7, isoAgo: 6, repairSeconds: 1200,
      statusText: 'In Isolation - Awaiting Information: software and operating system versions requested from the partner',
      service: { faultCategories: ['USB / connectivity'], internalNotes: 'Works on two bench machines with Serato DJ Lite 3.2. Need the customer software and OS versions.' },
      thread: [
        { days: 6, hour: 16, by: 'u-tech4', text: 'The unit works on our bench. Which DJ software version and operating system does the customer use?', visibility: 'public' },
        { days: 1, hour: 9, by: 'u-ret2', text: 'Customer uses Serato DJ Lite 3.0 on Windows 11 with a USB-C hub.', visibility: 'public' },
      ],
    },
    {
      id: 'r18', reqNo: 'REQ-20422', rmaNo: 'RMA-EU-306133', status: 'WITH_TECH', orgId: 'ACC-1004', productId: 'p-recital',
      ago: 12, purchaseAgo: 410, ticketNo: '48042', customerRef: 'MH-3302', customerName: 'Fleur de Jong',
      fault: 'Middle C triggers double notes at soft velocities.',
      receivedAgo: 8, location: 'W-02', techId: 'u-tech3p', assignedAgo: 7, startedAgo: 6, runningMins: 25, repairSeconds: 1800,
      service: { faultCategories: ['Pads / keys / faders'], internalNotes: 'Contact strip for keys 37-48 is dirty. Cleaning first; strip replacement if it comes back.' },
    },
    {
      id: 'r35', reqNo: 'REQ-20425', rmaNo: 'RMA-UK-208809', status: 'COMPLETE', orgId: 'ACC-1002', productId: 'p-mpkmini3',
      ago: 11, purchaseAgo: 70, ticketNo: '48055', customerRef: 'SW-55102', customerName: 'Store stock',
      fault: 'Keys 1-5 send no MIDI notes.', requested: 'Repair', workOrder: 'Replace',
      receivedAgo: 6, location: 'R-02', techId: 'u-tech4', assignedAgo: 5, startedAgo: 3, completedAgo: 2, repairSeconds: 900,
      service: { labourMins: 15, faultCategories: ['Pads / keys / faders'], externalNotes: 'Keybed fault confirmed. MPK Mini MK3 is Do Not Repair in Europe - handed to CX for a replacement.' },
      handoff: { type: 'Replacement', reason: 'Do Not Repair in Europe; keybed fault confirmed.' },
      thread: [{ days: 2, hour: 16, by: 'u-tech4', text: 'Keybed contacts corroded. Unit tagged for scrap once the replacement ships.', visibility: 'internal' }],
    },
    {
      id: 'r14', reqNo: 'REQ-20427', rmaNo: 'RMA-UK-208812', status: 'WITH_TECH', orgId: 'ACC-1002', productId: 'p-matriarch', serial: MATRIARCH,
      ago: 10, purchaseAgo: 330, ticketNo: '48060', customerRef: 'SW-55140', customerName: 'Hugo Lambert',
      fault: 'Two keys stick on the lower octave.', accessories: ['PSU / power cable', 'Audio cables'],
      receivedAgo: 7, location: 'R-03', techId: 'u-tech4', assignedAgo: 6, startedAgo: 5, runningMins: 20, repairSeconds: 4200,
      service: { faultCategories: ['Pads / keys / faders'], internalNotes: 'Key guide rails bent on F1 and G1. Ordering MAT-KEYBED-49 if straightening fails.' },
    },
    {
      id: 'r36', reqNo: 'REQ-20429', rmaNo: 'RMA-US-104558', status: 'COMPLETE', orgId: 'ACC-1003', productId: 'p-pt01',
      ago: 9, purchaseAgo: 150, ticketNo: '48102', customerRef: 'BS-1194', customerName: 'Walk-in customer',
      fault: 'Platter does not spin; the motor hums.', requested: 'Repair', workOrder: 'Credit',
      receivedAgo: 5, location: 'A-03', techId: 'u-tech2', assignedAgo: 4, startedAgo: 2, completedAgo: 1, repairSeconds: 1300,
      service: {
        labourMins: 20, faultCategories: ['Jog wheel / platter'], partsNeeded: [{ sku: 'PT01-BELT', qty: 1 }],
        externalNotes: 'The drive belt has perished. The part is end of life and out of stock everywhere - repair not possible, handed to CX for a credit.',
      },
      handoff: { type: 'Credit', reason: 'PT01 Scratch is end of life; drive belt PT01-BELT is out of stock at every centre.' },
    },
    {
      id: 'r37', reqNo: 'REQ-20431', status: 'DECLINED', orgId: 'ACC-1002', storeIdx: 1, productId: 'p-matriarch', serial: MATRIARCH,
      ago: 8, approvedAgo: 7, purchaseAgo: 330, pop: 'receipt-photo.jpg', ticketNo: '48139', customerRef: 'SW-55140-B', customerName: 'Hugo Lambert',
      fault: 'Keys stick on the lower octave (raised again by the Leeds store).',
      declineReason: 'Duplicate request - an RMA already exists for this unit',
      thread: [{ days: 7, hour: 11, by: 'u-cx2', text: 'Same serial as RMA-UK-208812, which is already with a technician at Ash Vale. Declined as a duplicate.', visibility: 'public' }],
    },
    {
      id: 'r26', reqNo: 'REQ-20432', rmaNo: 'RMA-US-104562', status: 'RECEIVED', orgId: 'ACC-1003', productId: 'p-recital',
      ago: 8, approvedAgo: 7, purchaseAgo: 60, ticketNo: '48144', customerRef: 'BS-1201', customerName: 'Store stock',
      fault: 'Sustain pedal input is ignored with any pedal.', receivedAgo: 0, location: 'GI-BAY-1',
      notes: 'Shipped with FedEx Ground at our cost.',
    },
    {
      id: 'r25', reqNo: 'REQ-20434', rmaNo: 'RMA-US-104564', status: 'RECEIVED', orgId: 'ACC-1003', productId: 'p-ranone', serial: RANE_REQUESTED,
      ago: 7, approvedAgo: 6, purchaseAgo: 100, ticketNo: '48166', customerRef: 'BS-1205', customerName: 'Tyrell James',
      fault: 'Left platter motor grinds and loses speed.', receivedAgo: 1, location: 'GI-BAY-1',
      check: {
        serial: RANE_RECEIVED,
        discrepancies: [`Serial number: the unit reads ${prettySerial(RANE_RECEIVED)}, the request says ${prettySerial(RANE_REQUESTED)}`],
      },
      thread: [{ days: 1, hour: 11, by: 'u-gi', text: 'Serial on the unit is different from the request. Unit kept in GI-BAY-1 until CX confirms.', visibility: 'internal' }],
    },
    {
      id: 'r07', reqNo: 'REQ-20441', rmaNo: 'RMA-US-104566', status: 'RECEIVED', orgId: 'ACC-1001', productId: 'p-mpclive2', serial: REPEAT,
      ago: 6, purchaseAgo: 300, ticketNo: '48233', customerRef: 'HMS-8812-R', customerName: 'Store stock', workOrder: 'Re-Repair',
      fault: 'Same pads (3 and 7) intermittent again after the repair in RMA-US-104511.',
      accessories: ['PSU / power cable', 'USB cable'], receivedAgo: 2, location: 'A-03', techId: 'u-tech', assignedAgo: 2,
      check: { accessories: ['PSU / power cable'], discrepancies: ['Accessories: USB cable listed on the request but not in the box'] },
      followBy: ['u-cx'],
      thread: [
        { days: 2, hour: 11, by: 'u-gi', text: 'USB cable missing from the box - photo attached. Flagged to CX.', visibility: 'internal' },
        { days: 1, hour: 15, by: 'u-tech', text: 'Same pads as RMA-US-104511. This time I will check the pad sensor flex, not only the pad assembly.', visibility: 'internal' },
      ],
    },
    {
      id: 'r12', reqNo: 'REQ-20443', status: 'DECLINED', orgId: 'ACC-1003', productId: 'p-elevate5',
      ago: 5, approvedAgo: 4, purchaseAgo: 70, ticketNo: '48251', customerRef: 'BS-1210', customerName: 'Store stock',
      fault: 'Left speaker crackles after the unit was dropped.', condition: 'Damaged', conditionComment: 'Cracked cabinet corner after a drop.',
      media: ['cracked-cabinet.jpg'], declineReason: 'Physical or liquid damage - not covered by warranty',
    },
    {
      id: 'r17', reqNo: 'REQ-20444', rmaNo: 'RMA-EU-306140', status: 'RECEIVED', orgId: 'ACC-1004', productId: 'p-prime4p',
      ago: 5, purchaseAgo: 260, ticketNo: '48258', customerRef: 'MH-3321', customerName: 'Joris Smit',
      fault: 'Touchscreen does not register touches in the lower third.',
      receivedAgo: 1, location: 'W-01', techId: 'u-tech3p', assignedAgo: 1,
      check: {
        condition: 'Heavily Used', conditionComment: 'Deep scratches on both jog wheels and the top panel.',
        discrepancies: ['Condition: the request says Slightly Used, the unit arrived Heavily Used'], reviewedById: 'u-cx2', reviewedAgo: 1,
      },
      thread: [
        { days: 1, hour: 11, by: 'u-tech5', text: 'Cosmetic condition is worse than reported. Photos attached.', visibility: 'internal' },
        { days: 1, hour: 12, by: 'u-cx2', text: 'Reviewed: the touchscreen fault is still covered by warranty. Cosmetic wear noted on the record.', visibility: 'internal' },
      ],
    },
    {
      id: 'r13', reqNo: 'REQ-20445', rmaNo: 'RMA-US-104573', status: 'RECEIVED', proformaId: 'PF-0001', productId: 'p-etherwave',
      ago: 4, approvedAgo: 4, purchaseAgo: 400, ticketNo: '48270', customerRef: 'TOUR-2026-02', fault: 'Volume antenna response is erratic on stage.',
      condition: 'Used', accessories: ['PSU / power cable', 'Case'], warranty: 'GOGW',
      receivedAgo: 1, location: 'A-02', techId: 'u-tech2', assignedAgo: 1,
      extra: [{ days: 4, hour: 15, who: 'Olivia Bennett', type: 'edit', text: 'Warranty set to GOGW (goodwill) - artist endorsement', visibility: 'internal' }],
      thread: [{ days: 4, hour: 15, by: 'u-cx', text: 'Artist endorsement - approved as goodwill with priority turnaround.', visibility: 'internal' }],
    },

    // ---------------------------------------------------------------- awaiting delivery and the approval queue
    {
      id: 'r30', reqNo: 'REQ-20447', rmaNo: 'RMA-US-104575', status: 'APPROVED', orgId: 'ACC-1003', productId: 'p-sc6000',
      ago: 4, approvedAgo: 3, purchaseAgo: 180, ticketNo: '48288', customerRef: 'BS-1214', customerName: 'Nina Alvarez',
      fault: 'Jog wheel touch sensitivity drops after an hour of use.', notes: 'We will ship by FedEx Ground and send the tracking number.',
    },
    {
      id: 'r31', reqNo: 'REQ-20448', rmaNo: 'RMA-US-104576', status: 'APPROVED', proformaId: 'PF-0001', productId: 'p-matriarch',
      ago: 3, hour: 12, approvedAgo: 3, purchaseAgo: 220, ticketNo: '48295', customerRef: 'TOUR-2026-03',
      fault: 'Filter cutoff jumps when the knob passes the middle position.', condition: 'Used', accessories: ['PSU / power cable', 'Case'],
    },
    {
      id: 'r04', reqNo: 'REQ-20449', rmaNo: 'RMA-US-104577', status: 'APPROVED', orgId: 'ACC-1001', productId: 'p-mpcone',
      ago: 3, hour: 13, purchaseAgo: 90, ticketNo: '48301', customerRef: 'HMS-8901', customerName: 'Jamal Brooks',
      fault: 'Unit does not power on with the supplied PSU.', condition: 'Like New', accessories: ['Complete package contents (from new)'],
    },
    {
      id: 'r32', reqNo: 'REQ-20450', rmaNo: 'RMA-UK-208830', status: 'APPROVED', orgId: 'ACC-1002', productId: 'p-mpcone',
      ago: 3, hour: 15, purchaseAgo: 50, ticketNo: '48310', customerRef: 'SW-55188', customerName: 'Store stock',
      fault: 'Pads 9-12 trigger the wrong samples.', condition: 'Like New',
    },
    {
      id: 'r10', reqNo: 'REQ-20451', status: 'PENDING', orgId: 'ACC-1003', productId: 'p-prime4p',
      ago: 2, hour: 9, purchaseAgo: 110, ticketNo: '48329', customerRef: 'BS-1189', customerName: 'Store stock',
      fault: 'Crossfader bleeds audio when fully closed.', condition: 'Damaged', conditionComment: 'Top panel dented in transit between our stores.',
      media: ['dented-corner.jpg'],
    },
    {
      id: 'r05', reqNo: 'REQ-20453', rmaNo: 'RMA-US-104582', status: 'APPROVED', orgId: 'ACC-1001', storeIdx: 2, productId: 'p-ranone', via: 'bulk',
      ago: 2, hour: 12, purchaseAgo: 150, ticketNo: '48344', customerRef: 'HMS-H-0411', customerName: 'Store stock',
      fault: 'Left platter motor makes a grinding noise and loses speed.', accessories: ['PSU / power cable', 'USB cable', 'Manual'],
    },
    {
      id: 'r20', reqNo: 'REQ-20454', rmaNo: 'RMA-EU-306145', status: 'APPROVED', orgId: 'ACC-1004', productId: 'p-mpclive2',
      ago: 2, hour: 15, approvedAgo: 1, purchaseAgo: 10, ticketNo: '48360', customerRef: 'MH-3340', customerName: 'Lars Hendriks',
      fault: 'Touchscreen cracked in transit to the customer.', condition: 'Damaged', conditionComment: 'Screen cracked, box crushed on delivery.',
      media: ['cracked-screen.jpg', 'crushed-box.jpg'],
      thread: [{ days: 1, hour: 11, by: 'u-cx2', text: 'Approved as warranty - the damage happened in transit to the customer. The store has opened a courier claim.', visibility: 'internal' }],
    },
    {
      id: 'r06', reqNo: 'REQ-20455', status: 'PENDING', orgId: 'ACC-1001', productId: 'p-mpkmini3',
      ago: 1, hour: 10, purchaseAgo: 60, ticketNo: '48371', customerRef: 'HMS-8933', customerName: 'Sofia Reyes',
      fault: 'Keys 1-5 send no MIDI notes.', accessories: ['USB cable'],
    },
    {
      id: 'r15', reqNo: 'REQ-20456', status: 'PENDING', orgId: 'ACC-1002', productId: 'p-ranone',
      ago: 1, hour: 12, purchaseAgo: 820, ticketNo: '48380', customerRef: 'SW-55190', customerName: 'Ella Morgan',
      fault: 'USB audio drops out every few minutes.', condition: 'Used',
      thread: [{ days: 1, hour: 15, by: 'u-cx2', text: 'Out of warranty. Asked Soundwave whether the customer wants a goodwill repair or a cost estimate.', visibility: 'internal' }],
    },
    {
      id: 'r28', reqNo: 'REQ-20457', status: 'PENDING', orgId: 'ACC-1004', productId: 'p-mpcone',
      ago: 1, hour: 14, purchaseAgo: 120, pop: 'kassabon-edited.jpg', ticketNo: '48386', customerRef: 'MH-3352', customerName: 'Bram Peeters',
      fault: 'Display goes white a few seconds after start-up.',
    },
    {
      id: 'r27', reqNo: 'REQ-20458', status: 'PENDING', orgId: 'ACC-1001', storeIdx: 2, productId: 'p-elevate5',
      ago: 0, hour: 9, purchaseAgo: null, pop: null, builtMonthsAgo: 8, ticketNo: '48392', customerRef: 'HMS-H-0420', customerName: 'Kevin Ortiz',
      fault: 'Right speaker hums with nothing connected.', accessories: ['PSU / power cable', 'Audio cables'],
      notes: 'Customer lost the receipt; bought in our Hartford store in the spring.',
    },
    {
      id: 'r29', reqNo: 'REQ-20459', status: 'PENDING', proformaId: 'PF-0002', productId: 'p-recital',
      ago: 0, hour: 13, purchaseAgo: 200, pop: 'order-confirmation.pdf', ticketNo: '48397', customerRef: 'PF-OWENS-01',
      fault: 'Display shows "E2" at start-up and the keys make no sound.', accessories: ['PSU / power cable'],
      notes: 'Bought from an online store that has closed; the order confirmation email is attached.',
    },

    // ---------------------------------------------------------------- internal service jobs (row 36)
    {
      id: 'i01', reqNo: 'INT-1041', status: 'ISO_SPARES', productId: 'p-prime4p', ago: 15, builtMonthsAgo: 18,
      internal: {
        raisedById: 'u-tech3p', centreId: 'BNL-3P', label: '3P Service Centre - BENELUX (internal job)', customerRef: 'BNL-DEMO-STOCK-04',
        reason: 'ex-demo Prime 4+ from a dealer event, refurbish to B-Stock',
      },
      fault: 'Ex-demo unit: dead pixels on the touchscreen and a scratchy crossfader. Full refurbishment to B-Stock.',
      condition: 'Used', soldAs: 'B-Stock', accessories: ['PSU / power cable'],
      location: 'ISO-B', techId: 'u-tech3p', assignedAgo: 15, startedAgo: 14, isoAgo: 13, repairSeconds: 3300,
      statusText: 'In Isolation - Awaiting Spares: 10" touchscreen module P4P-LCD-10 is out of stock at BNL-3P',
      service: {
        partsUsed: [{ sku: 'P4P-XFADER', qty: 1 }], partsNeeded: [{ sku: 'P4P-LCD-10', qty: 1 }], labourMins: 55, faultCategories: ['Display / screen'],
        internalNotes: 'Crossfader replaced. Touchscreen module requested from inMusic stock.',
      },
    },
    {
      id: 'i02', reqNo: 'INT-1042', status: 'WITH_TECH', productId: 'p-mpclive2', ago: 9, builtMonthsAgo: 11,
      internal: {
        raisedById: 'u-gi', centreId: 'US-RNO', label: 'inMusic B-Stock (internal job)', customerRef: 'UBS-RNO-2611',
        reason: 'unsellable customer return, refurbish to B-Stock',
      },
      fault: 'Unsellable return (UBS): cosmetic wear and a sticky data encoder. Refurbish and grade as B-Stock.',
      condition: 'Slightly Used', soldAs: 'B-Stock', accessories: ['PSU / power cable', 'USB cable'],
      location: 'QA-SHELF', techId: 'u-tech', assignedAgo: 8, startedAgo: 6, repairSeconds: 2400,
      service: {
        partsUsed: [{ sku: 'MPCL2-ENC', qty: 1 }], labourMins: 40, faultCategories: ['Encoder / pots'],
        internalNotes: 'Encoder replaced, pads cleaned. Clock paused until a QA shelf slot is free.',
      },
      extra: [{ days: 5, hour: 16, who: 'Jordan Lee', type: 'service', text: 'Repair clock paused (waiting for a QA shelf slot)', visibility: 'internal' }],
    },
  ];

  return seeds.map((s, i) => buildRma(s, i, ctx)).sort((a, b) => b.createdAt.localeCompare(a.createdAt) || a.id.localeCompare(b.id));
}

// ------------------------------------------------------------------ notifications

function buildNotifications(): Notification[] {
  const list: Notification[] = [
    {
      id: 'nt-01', at: hoursAgoIso(1.5), kind: 'approval', title: 'Approval queue: 6 requests waiting',
      text: 'Six requests failed the automatic checks (Do Not Repair, repair rights, warranty, proof of purchase, PROFORMA) and wait for an agent.',
      roles: ['cx', 'superadmin'], readBy: [],
    },
    {
      id: 'nt-02', at: at(2, 10), kind: 'mismatch', title: 'Goods-in mismatch: RMA-US-104566',
      text: 'USB cable listed on the request but not in the box. Review before the job starts.', rmaId: 'r07',
      roles: ['cx', 'superadmin'], readBy: [],
    },
    {
      id: 'nt-03', at: at(1, 10), kind: 'mismatch', title: 'Goods-in mismatch: RMA-US-104564',
      text: 'The serial number on the Rane ONE from Beat Street DJ Supply does not match the request.', rmaId: 'r25',
      roles: ['cx', 'superadmin'], readBy: [],
    },
    {
      id: 'nt-04', at: at(2, 16), kind: 'handoff', title: 'Replacement to process: RMA-UK-208809',
      text: 'MPK Mini MK3 is Do Not Repair in Europe; Chris Walker confirmed the fault. Process the replacement for Soundwave Pro Audio.', rmaId: 'r35',
      roles: ['cx', 'superadmin'], readBy: [],
    },
    {
      id: 'nt-05', at: at(1, 16), kind: 'handoff', title: 'Credit to process: RMA-US-104558',
      text: 'PT01 Scratch drive belt is end of life, so the unit cannot be repaired. Process the credit for Beat Street DJ Supply.', rmaId: 'r36',
      roles: ['cx', 'superadmin'], readBy: [],
    },
    {
      id: 'nt-06', at: at(11, 15), kind: 'message', title: 'New message from Harmony Music Store',
      text: 'Emma Clarke on RMA-US-104549: "Customer asks whether the estimate includes return shipping."', rmaId: 'r08',
      roles: ['cx'], readBy: ['u-cx'],
    },
    {
      id: 'nt-07', at: at(1, 9), kind: 'message', title: 'New message from Soundwave Pro Audio',
      text: 'Liam Hughes on RMA-UK-208806: "Customer uses Serato DJ Lite 3.0 on Windows 11 with a USB-C hub."', rmaId: 'r47',
      userIds: ['u-tech4', 'u-cx2'], readBy: [],
    },
    {
      id: 'nt-08', at: at(3, 14), kind: 'status', title: 'RMA approved: RMA-US-104577',
      text: 'MPC One+ approved automatically. The RMA PDF and the UPS label are ready to print.', rmaId: 'r04',
      userIds: ['u-ret'], readBy: ['u-ret'],
    },
    {
      id: 'nt-09', at: at(12, 15), kind: 'status', title: 'Estimate sent: RMA-US-104549',
      text: 'An out-of-warranty cost estimate (114 USD) is waiting for the customer.', rmaId: 'r08',
      userIds: ['u-ret'], readBy: ['u-ret'],
    },
    {
      id: 'nt-10', at: at(5, 15), kind: 'status', title: 'Your decision needed: RMA-US-104552',
      text: 'Micro DMX Interface is Do Not Repair. Choose a replacement or a credit.', rmaId: 'r24',
      userIds: ['u-ret'], readBy: [],
    },
    {
      id: 'nt-11', at: at(2, 13), kind: 'assigned', title: 'New job: RMA-US-104566',
      text: 'MPC Live II, Re-Repair, location A-03. Same unit as RMA-US-104511.', rmaId: 'r07',
      userIds: ['u-tech'], readBy: [],
    },
    {
      id: 'nt-12', at: at(1, 13), kind: 'assigned', title: 'New job: RMA-EU-306140',
      text: 'Prime 4+, location W-01. The goods-in mismatch was reviewed by CX.', rmaId: 'r17',
      userIds: ['u-tech3p'], readBy: [],
    },
    {
      id: 'nt-13', at: at(12, 9), kind: 'recall', title: 'Recall notice updated: SC6000 Prime',
      text: 'ECN-3022-14: replace the jog wheel ribbon cable before any other repair, free of charge. Staff only.',
      roles: ['cx', 'goodsin', 'tech', 'deptadmin', 'superadmin'], readBy: ['u-tech', 'u-admin', 'u-mgr'],
    },
    {
      id: 'nt-14', at: at(4, 9), kind: 'message', title: 'New compliance document: Prime 4+',
      text: 'The Prime 4+ Declaration of Conformity (CE / UKCA) was updated by inMusic Compliance.',
      roles: ['distributor'], readBy: [],
    },
  ];
  return list.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id));
}

// ------------------------------------------------------------------ sign-in log (rows 23, 31)

function buildLogins(users: User[]): LoginEvent[] {
  const IP: Record<string, string> = {
    'u-admin': '10.20.4.18', 'u-cx': '10.20.4.33', 'u-cx2': '10.20.6.14', 'u-mgr': '10.20.4.51', 'u-comp': '10.20.4.62',
    'u-prod': '10.20.4.70', 'u-gi': '10.40.1.12', 'u-tech': '10.40.1.27', 'u-tech2': '10.40.1.31', 'u-gi2': '10.60.2.9',
    'u-tech4': '10.60.2.21', 'u-ret': '192.168.12.40', 'u-ret2': '192.168.30.7', 'u-ret3': '192.168.1.115',
    'u-ret4': '192.168.50.22', 'u-ret5': '192.168.8.19', 'u-dist': '172.16.4.80', 'u-dist2': '172.16.9.12',
    'u-tech3p': '172.20.1.45', 'u-tech5': '172.20.1.46', 'u-tech6': '172.18.3.10', 'u-tech7': '172.19.0.33', 'u-old': '172.21.5.9',
  };
  const ok = (id: string, hoursAgo: number): LoginEvent => {
    const u = must(users.find((x) => x.id === id), `user ${id}`);
    return {
      id: '', at: hoursAgoIso(hoursAgo), userId: u.id, email: u.email, ip: IP[u.id] ?? '10.0.0.10',
      method: u.auth === 'sso' ? 'SSO (Entra ID)' : 'Password + 2FA', ok: true,
    };
  };
  const fail = (id: string, hoursAgo: number, method: LoginEvent['method'], reason: string): LoginEvent =>
    ({ ...ok(id, hoursAgo), method, ok: false, reason });

  const rotation = [
    'u-cx', 'u-tech', 'u-gi', 'u-admin', 'u-ret', 'u-tech3p', 'u-cx2', 'u-mgr', 'u-tech4', 'u-dist',
    'u-gi2', 'u-ret2', 'u-tech2', 'u-comp', 'u-ret3', 'u-tech5', 'u-dist2', 'u-ret4', 'u-prod',
  ];
  const events: LoginEvent[] = [];
  for (let i = 0; i < 34; i++) events.push(ok(rotation[(i * 7) % rotation.length], 0.6 + i * 9.6 + (i % 3) * 0.8));
  events.push(
    fail('u-ret', 20.4, 'Password', 'Wrong password'),
    ok('u-ret', 20.3),
    fail('u-ret5', 30.2, 'Password + 2FA', 'Organisation suspended'),
    fail('u-dist', 49.5, 'Password + 2FA', 'Wrong 2FA code'),
    fail('u-old', 74, 'Password', 'Account deactivated'),
    fail('u-ret3', 201.5, 'Password', 'Wrong password'),
  );
  return events
    .sort((a, b) => b.at.localeCompare(a.at))
    .map((e, i) => ({ ...e, id: `lg-${String(i + 1).padStart(3, '0')}` }));
}

// ------------------------------------------------------------------ audit trail (Phase 2, row 76)

function buildAudit(users: User[]): AuditEvent[] {
  const embargo = dayjs().add(21, 'day').format('DD MMM YYYY');
  const rows: [days: number, hour: number, actorId: string, action: string, entity: AuditEvent['entity'], entityId: string, detail: string][] = [
    [29, 10, 'u-admin', 'User created', 'User', 'u-tech6', 'Jonas Becker, Service Technician (3P) at Rheinklang Service GmbH; native sign-in with 2FA'],
    [29, 11, 'u-cx', 'RMA approved', 'RMA', 'r02', 'RMA-US-104538 approved by an agent: Do Not Repair in the USA, unit to be checked at Reno'],
    [28, 15, 'u-admin', 'Organisation scope changed', 'Organisation', 'ACC-1002', 'Soundwave Pro Audio brands: Moog added'],
    [26, 14, 'u-admin', 'Product DNR changed', 'Product', 'p-mpkmini3', 'MPK Mini MK3, Do Not Repair in Europe: off -> on'],
    [25, 9, 'u-admin', 'User deactivated', 'User', 'u-old', 'Javier Ortega deactivated: no longer with Iberia Audio Service'],
    [24, 16, 'u-admin', 'Organisation scope changed', 'Organisation', 'ACC-1003', 'Beat Street DJ Supply repair rights: on -> off (requests now go to the approval queue)'],
    [22, 10, 'u-admin', 'Role assigned', 'Role', 'u-comp', 'Hannah Weber: Department Admin, Compliance'],
    [21, 11, 'u-cx', 'Hand-off processed', 'RMA', 'r02', 'Replacement processed for RMA-US-104538; SAP order SO-7731042'],
    [19, 11, 'u-cx', 'RMA approved', 'RMA', 'r08', 'RMA-US-104549 approved by an agent: out of warranty, Cost Estimate'],
    [18, 15, 'u-tech', 'RMA status changed', 'RMA', 'r09', 'RMA-US-104541: With Technician -> In Isolation - Awaiting Spares'],
    [18, 10, 'u-admin', 'Product embargo set', 'Product', 'p-atlas', `Prime "Atlas" embargoed until ${embargo} 15:00; service files released earlier`],
    [16, 13, 'u-admin', 'Product DNR changed', 'Product', 'p-mtxprofx', 'Mixtrack Pro FX, Do Not Repair in Canada: off -> on'],
    [15, 11, 'u-cx', 'RMA approved', 'RMA', 'r24', 'RMA-US-104552 approved by an agent: Do Not Repair, unit to be checked at Reno'],
    [14, 9, 'u-mgr', 'Product file replaced', 'Product', 'p-prime4p', 'Prime 4+ Service Manual v2.1 uploaded (replaces v2.0)'],
    [12, 15, 'u-tech', 'RMA status changed', 'RMA', 'r08', 'RMA-US-104549: With Technician -> Estimate Sent'],
    [12, 9, 'u-admin', 'Recall notice updated', 'Product', 'p-sc6000', 'SC6000 Prime recall text updated: free of charge for the customer'],
    [10, 11, 'u-cx2', 'RMA approved', 'RMA', 'r35', 'RMA-UK-208809 approved by an agent: Do Not Repair in Europe'],
    [9, 10, 'u-admin', 'User created', 'User', 'u-prod', 'Grace Kim, Department Admin, Product; company SSO'],
    [8, 11, 'u-cx', 'RMA approved', 'RMA', 'r36', 'RMA-US-104558 approved by an agent: Beat Street DJ Supply has no automatic repair rights'],
    [7, 11, 'u-cx2', 'RMA declined', 'RMA', 'r37', 'REQ-20431 declined: Duplicate request - an RMA already exists for this unit'],
    [7, 12, 'u-cx', 'RMA approved', 'RMA', 'r26', 'RMA-US-104562 approved by an agent: no automatic repair rights'],
    [6, 11, 'u-cx', 'RMA approved', 'RMA', 'r25', 'RMA-US-104564 approved by an agent: no automatic repair rights'],
    [6, 16, 'u-admin', 'Organisation suspended', 'Organisation', 'ACC-1005', 'Groove Corner Music: active -> suspended (account on credit hold)'],
    [5, 15, 'u-tech', 'RMA status changed', 'RMA', 'r24', 'RMA-US-104552: With Technician -> Awaiting Customer'],
    [4, 11, 'u-cx', 'RMA declined', 'RMA', 'r12', 'REQ-20443 declined: Physical or liquid damage - not covered by warranty'],
    [4, 15, 'u-cx', 'RMA approved', 'RMA', 'r13', 'RMA-US-104573 approved by an agent: PROFORMA artist, GOGW'],
    [4, 9, 'u-comp', 'Product file replaced', 'Product', 'p-prime4p', 'Prime 4+ Declaration of Conformity (CE / UKCA) updated'],
    [3, 11, 'u-cx', 'RMA approved', 'RMA', 'r30', 'RMA-US-104575 approved by an agent: no automatic repair rights; recall flagged'],
    [3, 14, 'u-cx', 'RMA approved', 'RMA', 'r31', 'RMA-US-104576 approved by an agent: PROFORMA artist'],
    [1, 10, 'u-admin', 'User 2FA reset', 'User', 'u-dist', 'Kenji Mori: 2FA device reset after failed codes'],
    [1, 11, 'u-cx2', 'RMA approved', 'RMA', 'r20', 'RMA-EU-306145 approved by an agent: damaged in transit, warranty'],
    [1, 12, 'u-cx2', 'Goods-in mismatch reviewed', 'RMA', 'r17', 'RMA-EU-306140: condition differs from the request; accepted, warranty applies'],
  ];
  return rows
    .map(([days, hour, actorId, action, entity, entityId, detail]) => ({
      id: '', at: at(days, hour), actorId, actorName: must(users.find((u) => u.id === actorId), `user ${actorId}`).name,
      action, entity, entityId, detail,
    }))
    .sort((a, b) => b.at.localeCompare(a.at) || a.detail.localeCompare(b.detail))
    .map((e, i) => ({ ...e, id: `au-${String(i + 1).padStart(3, '0')}` }));
}

// ------------------------------------------------------------------ RMA record fields (row 24)

function buildFields(): RmaField[] {
  const f = (key: string, label: string, group: RmaField['group'], type: RmaField['type'], partnerVisible: boolean, required: boolean, custom = false): RmaField =>
    (custom ? { key, label, group, type, partnerVisible, required, custom } : { key, label, group, type, partnerVisible, required });
  return [
    f('reqNo', 'Request number', 'Request', 'text', true, true),
    f('rmaNo', 'RMA number', 'Request', 'text', true, false),
    f('status', 'Status', 'Request', 'select', true, true),
    f('customerRef', 'Customer reference', 'Request', 'text', true, true),
    f('workOrder', 'Work order', 'Request', 'select', true, true),
    f('warranty', 'Warranty', 'Request', 'select', true, true),
    f('serial', 'Serial number', 'Product', 'text', true, true),
    f('productId', 'Product', 'Product', 'select', true, true),
    f('purchaseDate', 'Purchase date', 'Product', 'date', true, false),
    f('popFile', 'Proof of purchase', 'Product', 'text', true, false),
    f('faultDescription', 'Fault description', 'Product', 'text', true, true),
    f('condition', 'Condition', 'Product', 'select', true, true),
    f('accessories', 'Accessories sent', 'Product', 'select', true, true),
    f('customerName', 'Customer name', 'Customer', 'text', true, true),
    f('returnAddress', 'Return address', 'Customer', 'text', true, true),
    f('serviceCentreId', 'Ship-to service centre', 'Logistics', 'select', true, true),
    f('trackingNo', 'Tracking number', 'Logistics', 'text', true, false),
    f('location', 'Warehouse location', 'Logistics', 'select', false, false),
    f('faultCategories', 'Fault categories', 'Service', 'select', false, false),
    f('labourMins', 'Labour (minutes)', 'Service', 'number', false, false),
    f('artistPriority', 'Artist / endorsement priority', 'Request', 'toggle', false, false, true),
    f('storeContact', 'Store contact name', 'Customer', 'text', true, false, true),
  ];
}

// ------------------------------------------------------------------ CSAT from Freshdesk (row 63)

function buildCsat(): CsatPoint[] {
  const table: [orgId: string, scores: number[], responses: number[]][] = [
    ['ACC-1001', [4.3, 4.4, 4.2, 4.5, 4.6, 4.7], [38, 42, 35, 47, 51, 44]],
    ['ACC-1002', [4.1, 4.0, 4.2, 4.3, 4.1, 4.4], [22, 19, 25, 27, 24, 29]],
    ['ACC-1003', [3.9, 3.7, 3.6, 3.8, 3.7, 3.9], [14, 12, 9, 15, 11, 13]],
    ['ACC-1004', [4.5, 4.6, 4.4, 4.7, 4.8, 4.6], [10, 8, 12, 11, 9, 14]],
    ['ACC-1005', [4.0, 3.8, 3.9, 3.7, 3.6, 3.8], [9, 8, 10, 8, 11, 8]],
  ];
  return table.flatMap(([orgId, scores, responses]) => scores.map((score, i) => ({
    orgId, month: dayjs().subtract(5 - i, 'month').format('YYYY-MM'), score, responses: responses[i],
  })));
}

// ------------------------------------------------------------------ the whole database

/** A complete, fresh copy of the demo database. Called on first load and by "Reset demo data". */
export function freshState(): DbState {
  const centres = buildCentres();
  const orgs = buildOrgs();
  const users = buildUsers();
  const proforma = buildProforma();
  const products = PRODUCT_SEEDS.map(product);
  const rmas = buildRmas({ products, orgs, users, proforma, centres });
  return {
    users,
    orgs,
    centres,
    products,
    rmas,
    proforma,
    notifications: buildNotifications(),
    logins: buildLogins(users),
    audit: buildAudit(users),
    fields: buildFields(),
    csat: buildCsat(),
    // The last number issued in each sequence; the next one is +1. RMA counters are per region prefix (RMA-US-, -UK-, -EU-).
    seq: { req: 20459, ticket: 48397, int: 1042, rma: { US: 104582, UK: 208830, EU: 306145 } },
    sapSync: null,
  };
}
