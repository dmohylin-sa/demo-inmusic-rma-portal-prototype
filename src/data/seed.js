// Sample data for the prototype. Every account, person, ticket and RMA here is fictional.
// Dates are generated relative to "today" so the demo always looks current.
import { S } from './constants.js';
import { daysAgoIso, dayjs } from '../lib/format.js';
import { makeSerial } from '../lib/serial.js';

export const DEMO_PASSWORD = 'demo1234';

// ---------------------------------------------------------------- service centres
export const CENTRES = [
  {
    id: 'US-RNO', code: 'US', name: 'inMusic Reno Service Centre', type: 'Internal', country: 'US',
    address: '1200 Service Way, Reno, NV 89502, USA', regions: ['US'], courier: 'UPS',
    locations: ['GI-BAY-1', 'A-01', 'A-02', 'A-03', 'B-01', 'B-02', 'ISO-RACK', 'QA-SHELF'],
    techIds: ['u-tech', 'u-tech2'],
  },
  {
    id: 'UK-ASV', code: 'UK', name: 'inMusic Ash Vale Service Centre', type: 'Internal', country: 'UK',
    address: 'Unit 4, Vale Business Park, Ash Vale GU12 5XX, UK', regions: ['UK', 'IE'], courier: 'DPD',
    locations: ['GI-1', 'R-01', 'R-02', 'R-03', 'ISO-1', 'QA-1'],
    techIds: ['u-tech4'],
  },
  {
    id: 'CA-3P', code: 'CA', name: '3P Service Centre - Canada', type: '3P', country: 'CA',
    address: 'Partner site, Mississauga, ON, Canada', regions: ['CA'], courier: 'Purolator',
    locations: ['IN-1', 'S-01', 'S-02'], techIds: [],
  },
  {
    id: 'DE-3P', code: 'DE', name: '3P Service Centre - Germany', type: '3P', country: 'DE',
    address: 'Partner site, Krefeld region, Germany', regions: ['DE', 'AT', 'CH'], courier: 'DHL',
    locations: ['WE-1', 'L-01', 'L-02'], techIds: [],
  },
  {
    id: 'BNL-3P', code: 'BNL', name: '3P Service Centre - BENELUX', type: '3P', country: 'BE',
    address: 'Partner site, Antwerp, Belgium', regions: ['NL', 'BE', 'LU'], courier: 'PostNL',
    locations: ['ONTV-1', 'W-01', 'W-02', 'ISO-B'], techIds: ['u-tech3p', 'u-tech5'],
  },
  {
    id: 'ES-3P', code: 'ES', name: '3P Service Centre - Spain', type: '3P', country: 'ES',
    address: 'Partner site, Barcelona, Spain', regions: ['ES', 'PT'], courier: 'SEUR',
    locations: ['REC-1', 'T-01'], techIds: [],
  },
];

// ---------------------------------------------------------------- accounts
const ALL_BRANDS = ['Akai Professional', 'Denon DJ', 'Numark', 'Rane', 'Alesis', 'M-Audio', 'Moog', 'SoundSwitch'];

export const ACCOUNTS = [
  {
    id: 'ACC-1001', name: 'Harmony Music Store', type: 'retailer', country: 'US', repairRights: true, labelEligible: true,
    brands: ['Akai Professional', 'Denon DJ', 'Numark', 'Rane', 'Alesis', 'M-Audio', 'SoundSwitch'],
    billing: '45 Westminster St, Providence, RI 02903, USA', phone: '+1 401 555 0142', email: 'service@harmonymusic.example',
    stores: [
      { id: 'S-PVD', name: 'Providence (flagship)', address: '45 Westminster St, Providence, RI 02903, USA', zip: '02903' },
      { id: 'S-BOS', name: 'Boston', address: '210 Newbury St, Boston, MA 02116, USA', zip: '02116' },
      { id: 'S-HFD', name: 'Hartford', address: '88 Pratt St, Hartford, CT 06103, USA', zip: '06103' },
    ],
  },
  {
    id: 'ACC-1002', name: 'Soundwave Pro Audio', type: 'retailer', country: 'UK', repairRights: true, labelEligible: true,
    brands: ['Akai Professional', 'Denon DJ', 'Numark', 'Rane', 'Moog'],
    billing: '12 Oldham St, Manchester M1 1JN, UK', phone: '+44 161 555 0198', email: 'returns@soundwave.example',
    stores: [
      { id: 'S-MAN', name: 'Manchester', address: '12 Oldham St, Manchester M1 1JN, UK', zip: 'M1 1JN' },
      { id: 'S-LDS', name: 'Leeds', address: '7 Call Lane, Leeds LS1 6DT, UK', zip: 'LS1 6DT' },
    ],
  },
  {
    id: 'ACC-1003', name: 'Beat Street DJ Supply', type: 'retailer', country: 'US', repairRights: false, labelEligible: false,
    brands: ['Denon DJ', 'Numark', 'Rane', 'Alesis'],
    billing: '901 E 6th St, Austin, TX 78702, USA', phone: '+1 512 555 0110', email: 'support@beatstreet.example',
    stores: [{ id: 'S-AUS', name: 'Austin', address: '901 E 6th St, Austin, TX 78702, USA', zip: '78702' }],
  },
  {
    id: 'ACC-1004', name: 'De Muziekhoek', type: 'retailer', country: 'NL', repairRights: true, labelEligible: true,
    brands: ['Akai Professional', 'Denon DJ', 'Alesis', 'SoundSwitch'],
    billing: 'Prinsengracht 300, 1016 HW Amsterdam, NL', phone: '+31 20 555 0177', email: 'service@muziekhoek.example',
    stores: [{ id: 'S-AMS', name: 'Amsterdam', address: 'Prinsengracht 300, 1016 HW Amsterdam, NL', zip: '1016 HW' }],
  },
  {
    id: 'ACC-2001', name: 'Pacific Rim Audio Distribution', type: 'distributor', country: 'AU', repairRights: false,
    brands: ALL_BRANDS, billing: 'Sydney NSW 2000, Australia', phone: '+61 2 5550 1234', email: 'service@pacificrim.example', stores: [],
  },
  {
    id: 'ACC-2002', name: 'Nordic Sound Import', type: 'distributor', country: 'SE', repairRights: false,
    brands: ALL_BRANDS, billing: 'Stockholm, Sweden', phone: '+46 8 555 0100', email: 'info@nordicsound.example', stores: [],
  },
];

export const PROFORMA = [
  {
    id: 'PF-0001', name: 'Kira Vale', kind: 'Artist', country: 'US', email: 'mgmt@kiravale.example', phone: '+1 310 555 0166',
    address: '1550 N Vine St, Los Angeles, CA 90028, USA', createdBy: 'Olivia Bennett', createdAt: daysAgoIso(60),
    note: 'Touring artist - endorsement contract. Priority turnaround.',
  },
  {
    id: 'PF-0002', name: 'Michael Owens', kind: 'End user', country: 'US', email: 'm.owens@mail.example', phone: '+1 775 555 0121',
    address: '33 Lake St, Reno, NV 89501, USA', createdBy: 'Olivia Bennett', createdAt: daysAgoIso(12),
    note: 'Bought from an online store that has closed.',
  },
];

// ---------------------------------------------------------------- users
export const USERS = [
  { id: 'u-ret', name: 'Emma Clarke', email: 'emma.clarke@harmonymusic.example', role: 'retailer', accountId: 'ACC-1001', title: 'Store Service Lead, Harmony Music Store', active: true, demo: true },
  { id: 'u-dist', name: 'Kenji Mori', email: 'kenji.mori@pacificrim.example', role: 'distributor', accountId: 'ACC-2001', title: 'Service & Compliance Manager, Pacific Rim Audio', active: true, demo: true },
  { id: 'u-cx', name: 'Olivia Bennett', email: 'olivia.bennett@inmusic.example', role: 'cx', title: 'CX Agent - Americas', active: true, demo: true },
  { id: 'u-gi', name: 'Marcus Reid', email: 'marcus.reid@inmusic.example', role: 'goodsin', centreId: 'US-RNO', title: 'Goods-In Lead, Reno', active: true, demo: true },
  { id: 'u-tech', name: 'Jordan Lee', email: 'jordan.lee@inmusic.example', role: 'tech', centreId: 'US-RNO', title: 'Service Technician, Reno (internal)', active: true, demo: true },
  { id: 'u-tech3p', name: 'Lotte Janssens', email: 'lotte@benelux-service.example', role: 'tech', centreId: 'BNL-3P', thirdParty: true, title: '3P Technician, BENELUX service partner', active: true, demo: true },
  { id: 'u-admin', name: 'Daniel Brooks', email: 'daniel.brooks@inmusic.example', role: 'admin', title: 'Service Systems Owner', active: true, demo: true },
  { id: 'u-mgr', name: 'Priya Shah', email: 'priya.shah@inmusic.example', role: 'manager', dept: 'Service', title: 'Service Operations Manager (Service dept admin)', active: true, demo: true },
  { id: 'u-tech2', name: 'Sam Patel', email: 'sam.patel@inmusic.example', role: 'tech', centreId: 'US-RNO', title: 'Service Technician, Reno', active: true },
  { id: 'u-tech4', name: 'Chris Walker', email: 'chris.walker@inmusic.example', role: 'tech', centreId: 'UK-ASV', title: 'Service Technician, Ash Vale', active: true },
  { id: 'u-gi2', name: 'Ruth Evans', email: 'ruth.evans@inmusic.example', role: 'goodsin', centreId: 'UK-ASV', title: 'Goods-In, Ash Vale', active: true },
  { id: 'u-cx2', name: 'Tom Fischer', email: 'tom.fischer@inmusic.example', role: 'cx', title: 'CX Agent - Europe', active: true },
  { id: 'u-ret2', name: 'Liam Hughes', email: 'liam@soundwave.example', role: 'retailer', accountId: 'ACC-1002', title: 'Returns Desk, Soundwave Pro Audio', active: true },
  { id: 'u-ret3', name: 'Noor Bakker', email: 'noor@muziekhoek.example', role: 'retailer', accountId: 'ACC-1004', title: 'Service, De Muziekhoek', active: true },
  { id: 'u-tech5', name: 'Pieter de Vries', email: 'pieter@benelux-service.example', role: 'tech', centreId: 'BNL-3P', thirdParty: true, title: '3P Technician, BENELUX service partner', active: true },
  { id: 'u-comp', name: 'Hannah Weber', email: 'hannah.weber@inmusic.example', role: 'manager', dept: 'Compliance', title: 'Compliance Admin', active: true },
  { id: 'u-old', name: 'Former Spain partner contact', email: 'old.contact@es-service.example', role: 'tech', centreId: 'ES-3P', thirdParty: true, title: '3P Technician, Spain', active: false },
];

// ---------------------------------------------------------------- products
function files(short, { battery = false } = {}) {
  return {
    service: [
      { name: `${short} Service Manual v2.1.pdf`, type: 'Service Manuals & Schematics', size: '14.2 MB' },
      { name: `${short} Schematics - main board rev C.pdf`, type: 'Service Manuals & Schematics', size: '6.8 MB' },
      { name: `ECN-07 ${short} - connector change.pdf`, type: 'ECNs', size: '0.4 MB' },
      { name: `${short} BOM.xlsx`, type: 'BOM (excel files)', size: '0.2 MB' },
      { name: `${short} Inspection Procedure.pdf`, type: 'Inspection Procedure', size: '1.1 MB' },
    ],
    testApps: [{ name: `${short} Test Utility 3.4 (Win / macOS)`, size: '48 MB' }],
    repairGuides: [
      { name: `How to open the ${short} chassis safely`, kind: 'video', duration: '06:12' },
      { name: `${short} - common faults FAQ`, kind: 'doc', size: '0.6 MB' },
      { name: `${short} - firmware recovery mode`, kind: 'video', duration: '04:05' },
    ],
    compliance: [
      { name: `${short} Declaration of Conformity (CE / UKCA).pdf`, type: 'DOC', size: '0.3 MB' },
      { name: `${short} FCC / IC test report.pdf`, type: 'Certificates & Reports', size: '2.4 MB' },
      { name: `${short} RoHS / REACH statement.pdf`, type: 'Certificates & Reports', size: '0.2 MB' },
      ...(battery ? [{ name: `${short} UN38.3 battery test summary.pdf`, type: 'Certificates & Reports', size: '0.9 MB' }] : []),
    ],
    marketing: [
      { name: `${short} hi-res product images.zip`, type: 'Images', size: '86 MB' },
      { name: `${short} sales deck 2026.pdf`, type: 'Sales deck', size: '12 MB' },
      { name: `${short} spec sheet.pdf`, type: 'Spec sheet', size: '1.3 MB' },
    ],
  };
}

function product(p) {
  const base = {
    plants: p.brand === 'Moog' ? ['1110'] : ['1010', '1110'],
    vendor: 'Contract manufacturer (sample)',
    countryOfOrigin: 'CN',
    internalBattery: false,
    serialFormat: 'inMusic',
    dnr: { USA: false, Canada: false, Europe: false, Japan: false },
    eol: false,
    supersededBy: null,
    recall: null,
    embargoDate: null,
    keyDealers: [],
    repairability: 2,
    weightKg: 2.5,
    dims: '400 x 300 x 80 mm',
    dateAdded: daysAgoIso(700),
    launchDate: daysAgoIso(600),
    lastModified: { at: daysAgoIso(9), by: 'Daniel Brooks' },
  };
  const merged = { ...base, ...p };
  merged.sapSkus = p.sapSkus || {
    USA: `${p.sku}-US`, CA: `${p.sku}-CA`, UK: `${p.sku}-UK`, EU: `${p.sku}-EU`, JP: `${p.sku}-JP`, AU: `${p.sku}-AU`,
  };
  merged.bStockMat = `${p.sku}-BS`;
  merged.bStockRepairMat = `${p.sku}-BSR`;
  merged.sapMaterialDesc = `${p.brand.toUpperCase()} ${p.name.toUpperCase()}`;
  merged.files = p.files || files(p.short, { battery: merged.internalBattery });
  merged.hsCode = p.hsCode || '8543.70';
  merged.euCommodity = p.euCommodity || '85437090';
  return merged;
}

export const PRODUCTS = [
  product({
    id: 'p-mpclive2', brand: 'Akai Professional', name: 'MPC Live II', short: 'MPC Live II', category: 'MIDI Controller w/ Sound Card',
    pid: '2670', sku: 'MPCLIVE2', engineeringCode: 'AK-ENG-2670', ean: '0694318024231', internalBattery: true,
    accessories: ['User Manual', 'Power Cords', 'USB Cable', 'Software Card', 'Sticker Sheet'],
    cost: { USA: 520, Canada: 545, Europe: 505, Japan: 530 }, trade: { USA: 1099, Canada: 1149, Europe: 1049, Japan: 1120 },
    repairability: 2, weightKg: 3.1, dims: '410 x 250 x 60 mm', keyDealers: ['Guitar Centre', 'Thomann'],
    parts: [
      { sku: 'MPCL2-PAD-ASSY', desc: 'Pad assembly (16 pads)', status: 'Active', cost: 38, price: 69 },
      { sku: 'MPCL2-PSU', desc: 'Internal PSU board', status: 'Active', cost: 44, price: 85 },
      { sku: 'MPCL2-LCD', desc: '7" touchscreen module', status: 'Active', cost: 96, price: 179 },
      { sku: 'MPCL2-BAT', desc: 'Battery pack', status: 'Active', cost: 41, price: 79 },
      { sku: 'MPCL2-ENC', desc: 'Data encoder', status: 'Active', cost: 6, price: 15 },
    ],
  }),
  product({
    id: 'p-mpcone', brand: 'Akai Professional', name: 'MPC One+', short: 'MPC One+', category: 'MIDI Controller w/ Sound Card',
    pid: '2681', sku: 'MPCONEPLUS', engineeringCode: 'AK-ENG-2681', ean: '0694318026112',
    accessories: ['User Manual', 'Power Cords', 'USB Cable', 'Software Card'],
    cost: { USA: 310, Canada: 325, Europe: 300, Japan: 320 }, trade: { USA: 699, Canada: 729, Europe: 669, Japan: 710 },
    repairability: 2, weightKg: 2.2, dims: '280 x 280 x 70 mm',
    parts: [
      { sku: 'MPC1P-PAD-ASSY', desc: 'Pad assembly (16 pads)', status: 'Active', cost: 31, price: 59 },
      { sku: 'MPC1P-LCD', desc: '7" touchscreen module', status: 'Active', cost: 88, price: 165 },
      { sku: 'MPC1P-MAIN', desc: 'Main board', status: 'Active', cost: 120, price: 229 },
    ],
  }),
  product({
    id: 'p-mpkmini3', brand: 'Akai Professional', name: 'MPK Mini MK3', short: 'MPK Mini MK3', category: 'MIDI Controller',
    pid: '2410', sku: 'MPKMINI3', engineeringCode: 'AK-ENG-2410', ean: '0694318023517',
    accessories: ['User Manual', 'USB Cable', 'Software Card'],
    cost: { USA: 38, Canada: 40, Europe: 37, Japan: 39 }, trade: { USA: 99, Canada: 109, Europe: 95, Japan: 105 },
    repairability: 1, weightKg: 0.75, dims: '318 x 181 x 44 mm', keyDealers: ['Costco', 'Amazon'],
    dnr: { USA: true, Canada: true, Europe: true, Japan: false },
    parts: [{ sku: 'MPKM3-KEYBED', desc: '25-key keybed', status: 'Do not list', cost: 14, price: 29 }],
  }),
  product({
    id: 'p-prime4p', brand: 'Denon DJ', name: 'Prime 4+', short: 'Prime 4+', category: 'DJ Player',
    pid: '3154', sku: 'PRIME4PLUS', engineeringCode: 'DN-ENG-3154', ean: '0694318025399',
    accessories: ['User Manual', 'Power Cords', 'USB Cable', 'Fader Insert Card', 'Cleaning Cloth'],
    cost: { USA: 1180, Canada: 1230, Europe: 1150, Japan: 1210 }, trade: { USA: 2499, Canada: 2599, Europe: 2399, Japan: 2550 },
    repairability: 3, weightKg: 11.3, dims: '826 x 446 x 79 mm', keyDealers: ['Guitar Centre', 'Sweeter Water', 'Thomann'],
    parts: [
      { sku: 'P4P-JOG-L', desc: 'Jog wheel assembly - left', status: 'Active', cost: 62, price: 119 },
      { sku: 'P4P-LCD-10', desc: '10" touchscreen module', status: 'Active', cost: 210, price: 389 },
      { sku: 'P4P-XFADER', desc: 'Crossfader', status: 'Active', cost: 12, price: 29 },
      { sku: 'P4P-PSU', desc: 'Internal PSU', status: 'Active', cost: 75, price: 139 },
    ],
  }),
  product({
    id: 'p-sc6000', brand: 'Denon DJ', name: 'SC6000 Prime', short: 'SC6000', category: 'DJ Player',
    pid: '3022', sku: 'SC6000PRIME', engineeringCode: 'DN-ENG-3022', ean: '0694318021131',
    accessories: ['User Manual', 'Power Cords', 'USB Cable'],
    cost: { USA: 640, Canada: 665, Europe: 620, Japan: 655 }, trade: { USA: 1499, Canada: 1549, Europe: 1449, Japan: 1520 },
    repairability: 2, weightKg: 5.4, dims: '445 x 345 x 122 mm',
    recall: {
      active: true, title: 'SAMPLE recall notice (demo data)',
      reason: 'Units built in a defined batch window: replace the jog wheel ribbon cable per ECN-3022-14 before any other repair. Free of charge for the customer.',
    },
    parts: [
      { sku: 'SC6K-JOG-RIB', desc: 'Jog wheel ribbon cable (ECN-3022-14)', status: 'Active', cost: 4, price: 12 },
      { sku: 'SC6K-JOG', desc: 'Jog wheel assembly', status: 'Active', cost: 58, price: 109 },
      { sku: 'SC6K-LCD', desc: '10.1" touchscreen', status: 'Active', cost: 160, price: 299 },
    ],
  }),
  product({
    id: 'p-mtxprofx', brand: 'Numark', name: 'Mixtrack Pro FX', short: 'Mixtrack Pro FX', category: 'MIDI Controller w/ Sound Card',
    pid: '1893', sku: 'MIXTRACKPROFX', engineeringCode: 'NU-ENG-1893', ean: '0676762122187',
    accessories: ['User Manual', 'USB Cable', 'Software Card'],
    cost: { USA: 72, Canada: 76, Europe: 70, Japan: 74 }, trade: { USA: 249, Canada: 269, Europe: 239, Japan: 259 },
    repairability: 1, weightKg: 2.6, dims: '554 x 274 x 58 mm', keyDealers: ['Costco', 'Amazon'],
    dnr: { USA: true, Canada: true, Europe: false, Japan: false },
    parts: [{ sku: 'MTPFX-JOG', desc: 'Jog wheel', status: 'Active', cost: 7, price: 18 }],
  }),
  product({
    id: 'p-pt01', brand: 'Numark', name: 'PT01 Scratch', short: 'PT01 Scratch', category: 'Turntable',
    pid: '1204', sku: 'PT01SCRATCH', engineeringCode: 'NU-ENG-1204', ean: '0676762121029',
    accessories: ['User Manual', 'Power Cords', 'Audio Cables'],
    cost: { USA: 48, Canada: 50, Europe: 47, Japan: 49 }, trade: { USA: 129, Canada: 139, Europe: 125, Japan: 135 },
    repairability: 1, weightKg: 2.1, eol: true, supersededBy: 'p-mtxprofx',
    parts: [{ sku: 'PT01-BELT', desc: 'Drive belt', status: 'EOL', cost: 2, price: 6 }],
  }),
  product({
    id: 'p-ranone', brand: 'Rane', name: 'ONE', short: 'Rane ONE', category: 'MIDI Controller w/ Sound Card',
    pid: '4100', sku: 'RANEONE', engineeringCode: 'RA-ENG-4100', ean: '0694318024897',
    accessories: ['User Manual', 'Power Cords', 'USB Cable', 'Fader Lube'],
    cost: { USA: 560, Canada: 585, Europe: 545, Japan: 575 }, trade: { USA: 1299, Canada: 1349, Europe: 1249, Japan: 1320 },
    repairability: 3, weightKg: 9.8, dims: '762 x 521 x 140 mm',
    parts: [
      { sku: 'R1-PLATTER-MOTOR', desc: 'Platter motor', status: 'Active', cost: 54, price: 99 },
      { sku: 'R1-MAG-XF', desc: 'MAG FOUR crossfader', status: 'Active', cost: 38, price: 79 },
    ],
  }),
  product({
    id: 'p-air192', brand: 'M-Audio', name: 'AIR 192|6', short: 'AIR 192|6', category: 'Audio Interface',
    pid: '5201', sku: 'AIR1926', engineeringCode: 'MA-ENG-5201', ean: '0694318021957',
    accessories: ['User Manual', 'USB Cable', 'Software Card'],
    cost: { USA: 58, Canada: 61, Europe: 56, Japan: 60 }, trade: { USA: 199, Canada: 219, Europe: 189, Japan: 209 },
    repairability: 1, weightKg: 1.1,
    parts: [{ sku: 'AIR6-PREAMP', desc: 'Pre-amp board', status: 'Active', cost: 18, price: 39 }],
  }),
  product({
    id: 'p-recital', brand: 'Alesis', name: 'Recital Pro', short: 'Recital Pro', category: 'Keyboard',
    pid: '6008', sku: 'RECITALPRO', engineeringCode: 'AL-ENG-6008', ean: '0694318019398',
    accessories: ['User Manual', 'Power Cords'],
    cost: { USA: 210, Canada: 220, Europe: 205, Japan: 215 }, trade: { USA: 449, Canada: 479, Europe: 429, Japan: 459 },
    repairability: 2, weightKg: 12.0, dims: '1290 x 290 x 100 mm',
    parts: [{ sku: 'RCP-KEYBED-88', desc: '88-key hammer-action keybed', status: 'Active', cost: 95, price: 179 }],
  }),
  product({
    id: 'p-elevate5', brand: 'Alesis', name: 'Elevate 5 MKII', short: 'Elevate 5 MKII', category: 'Powered Speaker',
    pid: '6051', sku: 'ELEVATE5MK2', engineeringCode: 'AL-ENG-6051', ean: '0694318017998',
    accessories: ['User Manual', 'Power Cords', 'Audio Cables'],
    cost: { USA: 64, Canada: 67, Europe: 62, Japan: 66 }, trade: { USA: 199, Canada: 209, Europe: 189, Japan: 205 },
    repairability: 1, weightKg: 6.0,
    parts: [{ sku: 'ELV5-AMP', desc: 'Amplifier board', status: 'Active', cost: 21, price: 45 }],
  }),
  product({
    id: 'p-etherwave', brand: 'Moog', name: 'Etherwave Theremin', short: 'Etherwave', category: 'Theremin',
    pid: '7031', sku: 'ETHERWAVE', engineeringCode: 'MG-ENG-7031', ean: '0694318027003',
    accessories: ['User Manual', 'Power Cords'],
    cost: { USA: 190, Canada: 198, Europe: 185, Japan: 195 }, trade: { USA: 429, Canada: 449, Europe: 409, Japan: 439 },
    repairability: 2, weightKg: 2.4, countryOfOrigin: 'US', vendor: 'Moog factory, Asheville',
    parts: [{ sku: 'EW-PITCH-ANT', desc: 'Pitch antenna', status: 'Active', cost: 12, price: 29 }],
  }),
  product({
    id: 'p-matriarch', brand: 'Moog', name: 'Matriarch', short: 'Matriarch', category: 'Synthesiser',
    pid: '7045', sku: 'MATRIARCH', engineeringCode: 'MG-ENG-7045', ean: '0694318027164',
    accessories: ['User Manual', 'Power Cords', 'Audio Cables'],
    cost: { USA: 980, Canada: 1020, Europe: 950, Japan: 1000 }, trade: { USA: 2199, Canada: 2299, Europe: 2099, Japan: 2250 },
    repairability: 3, weightKg: 15.0, countryOfOrigin: 'US', vendor: 'Moog factory, Asheville',
    parts: [
      { sku: 'MAT-KEYBED-49', desc: '49-key Fatar keybed', status: 'Active', cost: 140, price: 260 },
      { sku: 'MAT-PATCHBAY', desc: 'Patch bay board', status: 'Active', cost: 66, price: 129 },
    ],
  }),
  product({
    id: 'p-ssmicro', brand: 'SoundSwitch', name: 'Micro DMX Interface', short: 'Micro DMX', category: 'Lighting',
    pid: '8002', sku: 'SSMICRODMX', engineeringCode: 'SS-ENG-8002', ean: '0694318022350',
    accessories: ['User Manual', 'USB Cable', 'Software Card'],
    cost: { USA: 34, Canada: 36, Europe: 33, Japan: 35 }, trade: { USA: 99, Canada: 109, Europe: 95, Japan: 105 },
    repairability: 1, weightKg: 0.2, dnr: { USA: true, Canada: true, Europe: true, Japan: true },
    parts: [],
  }),
  product({
    id: 'p-atlas', brand: 'Denon DJ', name: 'Prime "Atlas" (codename)', short: 'Prime Atlas', category: 'DJ Player',
    pid: '3199', sku: 'PRIMEATLAS', engineeringCode: 'DN-ENG-3199', ean: '-',
    accessories: ['User Manual', 'Power Cords', 'USB Cable'],
    cost: { USA: 900, Canada: 940, Europe: 880, Japan: 920 }, trade: { USA: 1999, Canada: 2099, Europe: 1899, Japan: 2050 },
    repairability: 2, weightKg: 7.2, embargoDate: dayjs().add(21, 'day').hour(15).minute(0).toISOString(),
    launchDate: dayjs().add(21, 'day').toISOString(), dateAdded: daysAgoIso(30),
    parts: [{ sku: 'ATL-JOG', desc: 'Jog wheel assembly', status: 'Active', cost: 55, price: 105 }],
  }),
];

// ---------------------------------------------------------------- RMAs
const P = Object.fromEntries(PRODUCTS.map((p) => [p.id, p]));
const A = Object.fromEntries(ACCOUNTS.map((a) => [a.id, a]));

const SERIAL_LIVE_REPEAT = makeSerial('2670', 26, 4417);

function rma(o) {
  const product = P[o.productId];
  const acc = o.accountId ? A[o.accountId] : null;
  const pf = o.proformaId ? PROFORMA.find((x) => x.id === o.proformaId) : null;
  const store = acc?.stores?.[o.storeIdx || 0];
  const created = daysAgoIso(o.ago, 9 + (o.ago % 6));
  const base = {
    id: o.id,
    reqNo: o.reqNo,
    rmaNo: o.rmaNo || null,
    status: o.status,
    createdAt: created,
    lastUpdated: daysAgoIso(Math.max(0, Math.min(o.ago, o.updatedAgo ?? 0)), 15),
    raisedVia: o.via || 'portal',
    raisedBy: o.raisedBy || (pf ? 'Olivia Bennett' : acc ? (acc.id === 'ACC-1001' ? 'Emma Clarke' : `${acc.name} portal user`) : '-'),
    accountId: acc?.id || null,
    accountName: acc ? acc.name : 'PROFORMA',
    proformaId: pf?.id || null,
    storeLocation: store ? store.name : '-',
    customerRef: o.customerRef || '',
    customerName: pf ? pf.name : o.customerName || 'Store stock',
    customerAddress: pf ? pf.address : store?.address || acc?.billing,
    returnAddress: o.returnAddress || (pf ? pf.address : store?.address || acc?.billing),
    phone: pf ? pf.phone : acc?.phone,
    email: pf ? pf.email : acc?.email,
    country: pf ? pf.country : acc?.country,
    ticketNo: o.ticketNo,
    serial: o.serial || makeSerial(product.pid, o.builtMonthsAgo ?? 14, o.unit ?? 1000 + o.ago * 7),
    productId: product.id,
    productName: product.name,
    brand: product.brand,
    purchaseDate: o.purchaseAgo != null ? daysAgoIso(o.purchaseAgo) : null,
    popFile: o.pop === false ? null : o.pop || `POP-${o.reqNo}.pdf`,
    faultDescription: o.fault,
    condition: o.condition || 'Slightly Used',
    conditionComment: o.conditionComment || (o.condition && o.condition !== 'Like New' ? 'Normal wear, light scuffs on the top panel.' : ''),
    soldAs: o.soldAs || 'New',
    accessories: o.accessories || ['PSU / Power Cable', 'USB Cable'],
    media: o.media || [],
    workOrder: o.workOrder || 'Repair',
    notes: o.notes || '',
    serviceCentreId: o.centre,
    warranty: o.warranty || 'Warranty',
    autoDecision: o.autoDecision || { approved: o.status !== S.PENDING && o.status !== S.DECLINED, reasons: [] },
    declineReason: o.declineReason || null,
    sapRef: o.sapRef || null,
    approvedAt: o.status !== S.PENDING && o.status !== S.DECLINED ? daysAgoIso(o.ago, 11) : null,
    approvedBy: o.approvedBy || (o.status !== S.PENDING && o.status !== S.DECLINED ? (o.autoDecision?.approved === false ? 'Olivia Bennett' : 'Portal (auto-approved)') : null),
    dateReceived: o.receivedAgo != null ? daysAgoIso(o.receivedAgo, 10) : null,
    receivedBy: o.receivedAgo != null ? o.receivedBy || 'Marcus Reid' : null,
    location: o.location || null,
    dateAssigned: o.assignedAgo != null ? daysAgoIso(o.assignedAgo, 13) : null,
    techId: o.techId || null,
    repairStartedAt: o.repairStartedAt || null,
    repairSeconds: o.repairSeconds || 0,
    dateCompleted: o.completedAgo != null ? daysAgoIso(o.completedAgo, 16) : null,
    received: o.received || null,
    service: {
      partsUsed: [], labourMins: 0, faultCategories: [], estimate: null, externalNotes: '', internalNotes: '',
      ...(o.service || {}),
    },
    engineerMedia: o.engineerMedia || [],
    trackingNo: o.trackingNo || null,
    consignmentNo: o.consignmentNo || null,
    erpHandoff: o.erpHandoff || null,
    notesThread: o.notesThread || [],
    activity: [],
  };
  base.activity = buildActivity(base, o);
  return base;
}

function act(at, who, type, text, visibility = 'public') {
  return { at, who, type, text, visibility };
}

function buildActivity(r, o) {
  const out = [];
  const t = (days, h) => daysAgoIso(days, h);
  out.push(act(r.createdAt, r.raisedBy, 'created', `RMA request submitted via ${r.raisedVia === 'agent' ? 'agent console' : r.raisedVia === 'bulk' ? 'bulk CSV upload' : 'retailer portal'}`));
  out.push(act(r.createdAt, 'Freshdesk', 'freshdesk', `Ticket #${r.ticketNo} created and populated (RMA, product, serial)`, 'internal'));
  if (r.status === S.PENDING) {
    out.push(act(r.createdAt, 'Portal rules', 'system', `Routed to Pending Approval: ${(r.autoDecision.reasons || []).join('; ') || 'manual review'}`, 'internal'));
    return out;
  }
  if (r.status === S.DECLINED) {
    out.push(act(t(o.ago - 1 < 0 ? 0 : o.ago - 1, 11), 'Olivia Bennett', 'status', `Declined: ${r.declineReason}`));
    out.push(act(t(o.ago - 1 < 0 ? 0 : o.ago - 1, 11), 'Freshdesk', 'freshdesk', 'Public note posted - decline reason emailed to the customer', 'internal'));
    return out;
  }
  out.push(act(r.approvedAt, r.approvedBy, 'status', `RMA approved - ${r.rmaNo} issued, status Awaiting Delivery`));
  out.push(act(r.approvedAt, 'Portal', 'email', `"RMA Approved" email sent with RMA PDF${A[r.accountId]?.labelEligible ? ' and courier label' : ''}`));
  if (r.dateReceived) {
    out.push(act(r.dateReceived, r.receivedBy, 'status', `Scanned in at goods-in - status Received`));
    out.push(act(r.dateReceived, 'Freshdesk', 'freshdesk', 'Public note: unit received at the service centre', 'internal'));
  }
  if (o.discrepancy) out.push(act(r.dateReceived, 'Portal', 'alert', o.discrepancy, 'internal'));
  if (r.dateAssigned) out.push(act(r.dateAssigned, r.receivedBy, 'system', `Booked to location ${r.location}; assigned to ${techName(r.techId)}`, 'internal'));
  if ([S.WITH_TECH, S.ISO_SPARES, S.ISO_INFO, S.ESTIMATE, S.AWAIT_CUST, S.COMPLETE].includes(r.status)) {
    out.push(act(t(o.startedAgo ?? o.assignedAgo ?? 0, 14), techName(r.techId), 'status', 'Job started - status With Technician, repair clock running'));
  }
  if (r.status === S.ISO_SPARES) out.push(act(t(o.isoAgo ?? 3, 12), techName(r.techId), 'status', 'In Isolation - Awaiting Spares (part on back order)'));
  if (r.status === S.ESTIMATE) out.push(act(t(o.isoAgo ?? 2, 12), techName(r.techId), 'status', 'Estimate Sent - out of warranty, cost estimate emailed'));
  if (r.status === S.COMPLETE) {
    out.push(act(r.dateCompleted, techName(r.techId), 'status', r.erpHandoff ? `Work order switched to ${r.erpHandoff.type}; marked Complete` : 'Repair complete - clock stopped, Date Completed stamped'));
    out.push(act(r.dateCompleted, 'Freshdesk', 'freshdesk', 'Public note: RMA complete - customer notified', 'internal'));
  }
  return out;
}

function techName(id) {
  return USERS.find((u) => u.id === id)?.name || '-';
}

export function buildRmas() {
  return [
    // ---- Harmony Music Store (US -> Reno)
    rma({
      id: 'r01', reqNo: 'REQ-20381', rmaNo: 'RMA-US-104511', status: S.COMPLETE, accountId: 'ACC-1001', productId: 'p-mpclive2',
      serial: SERIAL_LIVE_REPEAT, ago: 41, purchaseAgo: 300, receivedAgo: 35, assignedAgo: 34, startedAgo: 33, completedAgo: 31,
      techId: 'u-tech', location: 'A-02', centre: 'US-RNO', ticketNo: '47702', customerRef: 'HMS-8812', customerName: 'Store stock',
      fault: 'Pads 3 and 7 do not respond at any velocity.', repairSeconds: 5400,
      service: { partsUsed: [{ sku: 'MPCL2-PAD-ASSY', desc: 'Pad assembly (16 pads)', qty: 1 }], labourMins: 90, faultCategories: ['Pads / keys / faders'], externalNotes: 'Pad assembly replaced, all pads calibrated and tested.' },
    }),
    rma({
      id: 'r02', reqNo: 'REQ-20397', rmaNo: 'RMA-US-104538', status: S.COMPLETE, accountId: 'ACC-1001', productId: 'p-mtxprofx',
      ago: 30, purchaseAgo: 120, receivedAgo: 25, assignedAgo: 24, startedAgo: 23, completedAgo: 22, techId: 'u-tech2', location: 'B-01',
      centre: 'US-RNO', ticketNo: '47851', customerRef: 'HMS-8840', fault: 'Right jog wheel slips, no touch detection.',
      workOrder: 'Replace', erpHandoff: { type: 'Replace', processed: false, at: daysAgoIso(22, 16) }, repairSeconds: 1500,
      service: { labourMins: 25, faultCategories: ['Jog wheel / platter'], externalNotes: 'Product is Do Not Repair in the USA - replacement issued.' },
    }),
    rma({
      id: 'r03', reqNo: 'REQ-20430', rmaNo: 'RMA-US-104560', status: S.WITH_TECH, accountId: 'ACC-1001', storeIdx: 1, productId: 'p-prime4p',
      ago: 14, purchaseAgo: 200, receivedAgo: 9, assignedAgo: 8, startedAgo: 1, techId: 'u-tech', location: 'A-01', centre: 'US-RNO',
      ticketNo: '48120', customerRef: 'HMS-B-2290', customerName: 'Ryan Castillo', fault: 'Left deck screen flickers after 20 minutes of use.',
      repairStartedAt: new Date(Date.now() - 47 * 60 * 1000).toISOString(), repairSeconds: 3600,
      service: { faultCategories: ['Display / screen'], internalNotes: 'Flicker reproduced after warm-up. Suspect LCD flex.' },
      engineerMedia: ['Bench test - flicker.mp4', 'LCD flex connector.jpg'],
    }),
    rma({
      id: 'r04', reqNo: 'REQ-20449', rmaNo: 'RMA-US-104577', status: S.APPROVED, accountId: 'ACC-1001', productId: 'p-mpcone',
      ago: 3, purchaseAgo: 90, centre: 'US-RNO', ticketNo: '48301', customerRef: 'HMS-8901', fault: 'Unit does not power on with the supplied PSU.',
      condition: 'Like New', accessories: ['Complete Package Contents (from new)'], trackingNo: '1Z999AA10123456784', consignmentNo: 'UPS-RMA-77812',
    }),
    rma({
      id: 'r05', reqNo: 'REQ-20453', rmaNo: 'RMA-US-104582', status: S.APPROVED, accountId: 'ACC-1001', storeIdx: 2, productId: 'p-ranone',
      ago: 2, purchaseAgo: 150, centre: 'US-RNO', ticketNo: '48344', customerRef: 'HMS-H-0411', customerName: 'Store stock',
      fault: 'Left platter motor makes a grinding noise and loses speed.', accessories: ['PSU / Power Cable', 'USB Cable', 'Manual'],
      consignmentNo: 'UPS-RMA-77840',
    }),
    rma({
      id: 'r06', reqNo: 'REQ-20455', status: S.PENDING, accountId: 'ACC-1001', productId: 'p-mpkmini3', ago: 1, purchaseAgo: 60,
      centre: 'US-RNO', ticketNo: '48371', customerRef: 'HMS-8933', fault: 'Keys 1-5 send no MIDI notes.',
      autoDecision: { approved: false, reasons: ['Product is flagged Do Not Repair in USA - agent to choose replace or credit'] },
    }),
    rma({
      id: 'r07', reqNo: 'REQ-20441', rmaNo: 'RMA-US-104566', status: S.RECEIVED, accountId: 'ACC-1001', productId: 'p-mpclive2',
      serial: SERIAL_LIVE_REPEAT, ago: 6, purchaseAgo: 300, receivedAgo: 2, assignedAgo: 2, techId: 'u-tech', location: 'A-03',
      centre: 'US-RNO', ticketNo: '48233', customerRef: 'HMS-8812-R', workOrder: 'Re-Repair', fault: 'Same pads (3 and 7) intermittent again after repair.',
      accessories: ['PSU / Power Cable', 'USB Cable'],
      received: { serial: SERIAL_LIVE_REPEAT, productId: 'p-mpclive2', condition: 'Slightly Used', conditionComment: 'Matches request.', accessories: ['PSU / Power Cable'], photos: ['Goods-in photo 1.jpg'], discrepancies: ['Accessories: USB Cable listed on the request but not received'] },
      discrepancy: 'Discrepancy flagged to CX: USB Cable listed on the request but not received',
    }),
    rma({
      id: 'r08', reqNo: 'REQ-20412', rmaNo: 'RMA-US-104549', status: S.ESTIMATE, accountId: 'ACC-1001', productId: 'p-air192',
      ago: 20, purchaseAgo: 520, receivedAgo: 16, assignedAgo: 15, startedAgo: 14, isoAgo: 12, techId: 'u-tech', location: 'B-02',
      centre: 'US-RNO', ticketNo: '47990', customerRef: 'HMS-8866', warranty: 'Out Of Warranty - Cost Estimate', workOrder: 'Estimate',
      fault: 'No audio on output 3/4.', autoDecision: { approved: false, reasons: ['Out of warranty (purchased 17 months ago)'] }, approvedBy: 'Olivia Bennett',
      repairSeconds: 2400,
      service: { faultCategories: ['Audio output'], estimate: { parts: 39, labour: 65, shipping: 25, currency: 'USD' }, externalNotes: 'Output stage op-amp failed. Estimate sent.' },
    }),
    rma({
      id: 'r09', reqNo: 'REQ-20405', rmaNo: 'RMA-US-104541', status: S.ISO_SPARES, accountId: 'ACC-1001', productId: 'p-sc6000',
      ago: 26, purchaseAgo: 240, receivedAgo: 22, assignedAgo: 21, startedAgo: 20, isoAgo: 18, techId: 'u-tech', location: 'ISO-RACK',
      centre: 'US-RNO', ticketNo: '47930', customerRef: 'HMS-8851', fault: 'Jog wheel stops responding mid-set.', repairSeconds: 2700,
      service: { partsUsed: [{ sku: 'SC6K-JOG-RIB', desc: 'Jog wheel ribbon cable (ECN-3022-14)', qty: 1 }], faultCategories: ['Jog wheel / platter'], internalNotes: 'Recall ECN applied. Jog assembly also worn - on back order.' },
    }),

    // ---- Beat Street DJ Supply (US, no automatic repair rights)
    rma({
      id: 'r10', reqNo: 'REQ-20451', status: S.PENDING, accountId: 'ACC-1003', productId: 'p-prime4p', ago: 2, purchaseAgo: 110,
      centre: 'US-RNO', ticketNo: '48329', customerRef: 'BS-1189', customerName: 'Store stock', fault: 'Crossfader bleeds audio when fully closed.',
      autoDecision: { approved: false, reasons: ['Account has no automatic repair rights'] },
    }),
    rma({
      id: 'r11', reqNo: 'REQ-20457', status: S.PENDING, accountId: 'ACC-1003', productId: 'p-pt01', ago: 0, serial: 'TBA', pop: false,
      centre: 'US-RNO', ticketNo: '48390', customerRef: 'BS-1194', customerName: 'Walk-in customer', fault: 'Platter does not spin.',
      autoDecision: { approved: false, reasons: ['Account has no automatic repair rights', 'Serial number is TBA', 'Proof of purchase missing'] },
    }),
    rma({
      id: 'r12', reqNo: 'REQ-20436', status: S.DECLINED, accountId: 'ACC-1003', productId: 'p-elevate5', ago: 5, purchaseAgo: 70,
      centre: 'US-RNO', ticketNo: '48177', customerRef: 'BS-1170', fault: 'Left speaker crackles, was dropped.', condition: 'Damaged',
      conditionComment: 'Cracked cabinet corner after a drop.', declineReason: 'Physical / liquid damage reported - not covered by warranty',
      autoDecision: { approved: false, reasons: ['Account has no automatic repair rights', 'Condition reported as Damaged'] },
    }),

    // ---- PROFORMA (artist via CX)
    rma({
      id: 'r13', reqNo: 'REQ-20445', rmaNo: 'RMA-US-104573', status: S.RECEIVED, proformaId: 'PF-0001', productId: 'p-etherwave', via: 'agent',
      ago: 4, purchaseAgo: 400, receivedAgo: 1, assignedAgo: 1, techId: 'u-tech2', location: 'A-02', centre: 'US-RNO', ticketNo: '48270',
      customerRef: 'TOUR-2026', fault: 'Volume antenna response is erratic.', condition: 'Used', accessories: ['PSU / Power Cable', 'Case'],
      autoDecision: { approved: false, reasons: ['PROFORMA contact - agent approval'] }, approvedBy: 'Olivia Bennett',
    }),

    // ---- Soundwave Pro Audio (UK -> Ash Vale)
    rma({
      id: 'r14', reqNo: 'REQ-20421', rmaNo: 'RMA-UK-208812', status: S.WITH_TECH, accountId: 'ACC-1002', productId: 'p-matriarch',
      ago: 10, purchaseAgo: 330, receivedAgo: 7, assignedAgo: 6, startedAgo: 5, techId: 'u-tech4', location: 'R-02', centre: 'UK-ASV',
      ticketNo: '48060', customerRef: 'SW-55102', fault: 'Two keys stick on the lower octave.', repairSeconds: 4200,
      repairStartedAt: new Date(Date.now() - 20 * 60 * 1000).toISOString(),
    }),
    rma({
      id: 'r15', reqNo: 'REQ-20456', status: S.PENDING, accountId: 'ACC-1002', productId: 'p-ranone', ago: 1, purchaseAgo: 820,
      centre: 'UK-ASV', ticketNo: '48380', customerRef: 'SW-55190', fault: 'USB audio drops out every few minutes.',
      autoDecision: { approved: false, reasons: ['Out of warranty (purchased 27 months ago) - set GOGW or cost estimate'] },
    }),
    rma({
      id: 'r16', reqNo: 'REQ-20360', rmaNo: 'RMA-UK-208790', status: S.COMPLETE, accountId: 'ACC-1002', productId: 'p-mpclive2',
      ago: 45, purchaseAgo: 200, receivedAgo: 40, assignedAgo: 39, startedAgo: 38, completedAgo: 36, techId: 'u-tech4', location: 'R-01',
      centre: 'UK-ASV', ticketNo: '47610', customerRef: 'SW-54980', fault: 'Battery does not charge.', repairSeconds: 3300,
      service: { partsUsed: [{ sku: 'MPCL2-BAT', desc: 'Battery pack', qty: 1 }], labourMins: 55, faultCategories: ['Power / PSU'] },
    }),

    // ---- De Muziekhoek (NL -> BENELUX 3P)
    rma({
      id: 'r17', reqNo: 'REQ-20438', rmaNo: 'RMA-EU-306140', status: S.RECEIVED, accountId: 'ACC-1004', productId: 'p-prime4p',
      ago: 5, purchaseAgo: 260, receivedAgo: 1, assignedAgo: 1, techId: 'u-tech3p', location: 'W-01', centre: 'BNL-3P', ticketNo: '48201',
      customerRef: 'MH-3321', fault: 'Touchscreen does not register touches in the lower third.', receivedBy: 'BENELUX goods-in',
    }),
    rma({
      id: 'r18', reqNo: 'REQ-20419', rmaNo: 'RMA-EU-306133', status: S.WITH_TECH, accountId: 'ACC-1004', productId: 'p-recital',
      ago: 12, purchaseAgo: 410, receivedAgo: 8, assignedAgo: 7, startedAgo: 6, techId: 'u-tech3p', location: 'W-02', centre: 'BNL-3P',
      ticketNo: '48022', customerRef: 'MH-3302', fault: 'Middle C key triggers double notes.', receivedBy: 'BENELUX goods-in', repairSeconds: 1800,
    }),
    rma({
      id: 'r19', reqNo: 'REQ-20389', rmaNo: 'RMA-EU-306121', status: S.COMPLETE, accountId: 'ACC-1004', productId: 'p-mpcone',
      ago: 28, purchaseAgo: 160, receivedAgo: 24, assignedAgo: 23, startedAgo: 22, completedAgo: 20, techId: 'u-tech3p', location: 'W-01',
      centre: 'BNL-3P', ticketNo: '47801', customerRef: 'MH-3270', fault: 'Encoder skips values.', receivedBy: 'BENELUX goods-in', repairSeconds: 2100,
      service: { partsUsed: [], labourMins: 35, faultCategories: ['Encoder / pots'], externalNotes: 'Encoder cleaned and re-seated.' },
    }),
    rma({
      id: 'r20', reqNo: 'REQ-20454', rmaNo: 'RMA-EU-306145', status: S.APPROVED, accountId: 'ACC-1004', productId: 'p-mpclive2',
      ago: 1, purchaseAgo: 75, centre: 'BNL-3P', ticketNo: '48360', customerRef: 'MH-3340', fault: 'Touchscreen cracked in transit to the customer.',
      condition: 'Damaged', conditionComment: 'Screen cracked, box crushed on delivery.', workOrder: 'Repair',
    }),
  ];
}

// ---------------------------------------------------------------- notifications
export function buildNotifications() {
  return [
    { id: 'n1', at: daysAgoIso(2, 10), roles: ['cx', 'admin'], title: 'Goods-in discrepancy', text: 'RMA-US-104566: USB Cable listed on the request but not received.', rmaId: 'r07', kind: 'mismatch', readBy: [] },
    { id: 'n2', at: daysAgoIso(22, 16), roles: ['cx', 'admin'], title: 'Replace / credit hand-off', text: 'RMA-US-104538: work order switched to Replace - process in the ERP.', rmaId: 'r02', kind: 'handoff', readBy: [] },
    { id: 'n3', at: daysAgoIso(1, 9), roles: ['cx', 'admin'], title: '3 new requests in the approval queue', text: 'Pending Approval queue has new requests that failed the automatic checks.', kind: 'queue', readBy: [] },
    { id: 'n4', at: daysAgoIso(2, 13), userId: 'u-tech', title: 'New job assigned', text: 'RMA-US-104566 (MPC Live II, Re-Repair) is in your Jobs Waiting list.', rmaId: 'r07', kind: 'job', readBy: [] },
    { id: 'n5', at: daysAgoIso(3, 11), userId: 'u-ret', title: 'RMA approved', text: 'RMA-US-104577 approved - RMA PDF and UPS label are ready.', rmaId: 'r04', kind: 'status', readBy: [] },
    { id: 'n6', at: daysAgoIso(12, 12), userId: 'u-ret', title: 'Estimate sent', text: 'RMA-US-104549: an out-of-warranty cost estimate is waiting for you.', rmaId: 'r08', kind: 'status', readBy: [] },
    { id: 'n7', at: daysAgoIso(4, 9), roles: ['distributor'], title: 'New compliance document', text: 'Prime 4+ UKCA Declaration of Conformity was updated.', kind: 'library', readBy: [] },
    { id: 'n8', at: daysAgoIso(1, 14), userId: 'u-tech3p', title: 'New job assigned', text: 'RMA-EU-306140 (Prime 4+) is in your Jobs Waiting list.', rmaId: 'r17', kind: 'job', readBy: [] },
  ];
}

// ---------------------------------------------------------------- login audit log
export function buildAudit() {
  const rows = [
    ['Daniel Brooks', 'u-admin', true, '10.20.4.18', 0.05],
    ['Olivia Bennett', 'u-cx', true, '10.20.4.33', 0.2],
    ['Marcus Reid', 'u-gi', true, '10.40.1.12', 0.4],
    ['Jordan Lee', 'u-tech', true, '10.40.1.27', 0.45],
    ['emma.clarke@harmonymusic.example', 'u-ret', false, '73.12.88.4', 0.9],
    ['Emma Clarke', 'u-ret', true, '73.12.88.4', 0.91],
    ['Lotte Janssens', 'u-tech3p', true, '81.244.10.7', 1.1],
    ['unknown@spam.example', null, false, '185.220.101.3', 1.6],
    ['Kenji Mori', 'u-dist', true, '203.0.113.50', 2.2],
    ['Priya Shah', 'u-mgr', true, '10.20.4.51', 2.5],
    ['Former Spain partner contact', 'u-old', false, '88.1.20.9', 3.0],
  ];
  return rows.map(([who, userId, ok, ip, days], i) => ({
    id: `a${i}`, at: dayjs().subtract(days * 24, 'hour').toISOString(), who, userId, ok, ip,
    detail: ok ? 'Login success' : userId === 'u-old' ? 'Account deactivated' : 'Invalid credentials',
  }));
}

// ---------------------------------------------------------------- RMA field catalogue (Super Admin)
export const RMA_FIELDS = [
  { key: 'rmaNo', label: 'RMA Number', group: 'Identity', type: 'Auto', required: true, writers: 'Portal' },
  { key: 'serviceCentre', label: 'Ship-To Service Centre', group: 'Identity', type: 'Lookup', required: true, writers: 'Portal, CX Agent' },
  { key: 'customerRef', label: 'Customer Ref', group: 'Customer', type: 'Text', required: true, writers: 'Retailer, CX Agent' },
  { key: 'returnAddress', label: 'Return Address', group: 'Customer', type: 'Address', required: true, writers: 'Retailer, CX Agent' },
  { key: 'serial', label: 'Product Serial Number', group: 'Product', type: 'Serial / barcode', required: true, writers: 'Retailer, CX Agent, Goods-In, Technician' },
  { key: 'purchaseDate', label: 'Purchase Date', group: 'Product', type: 'Date', required: false, writers: 'Retailer, Technician' },
  { key: 'warranty', label: 'Warranty Status', group: 'Product', type: 'Select', required: true, writers: 'Portal, CX Agent, Technician' },
  { key: 'condition', label: 'Product Condition', group: 'Problem', type: 'Select + comment', required: true, writers: 'Retailer, Goods-In, Technician' },
  { key: 'accessories', label: 'Accessories Provided', group: 'Problem', type: 'Checklist', required: true, writers: 'Retailer, Goods-In, Technician' },
  { key: 'workOrder', label: 'Work Order Requested', group: 'Problem', type: 'Select', required: true, writers: 'Retailer, CX Agent, Technician' },
  { key: 'location', label: 'Warehouse Location', group: 'Logistics', type: 'Lookup', required: false, writers: 'Goods-In' },
  { key: 'partsUsed', label: 'Parts Used / Needed', group: 'Service', type: 'BOM lookup', required: false, writers: 'Technician' },
  { key: 'faultCategories', label: 'Fault Categories', group: 'Service', type: 'Multi-select', required: false, writers: 'Technician' },
  { key: 'artistFlag', label: 'Artist / endorsement priority', group: 'Custom', type: 'Checkbox', required: false, writers: 'CX Agent', custom: true },
];

// ---------------------------------------------------------------- automation rules (read-only view)
export const RULES = [
  { id: 'R1', name: 'Distributor block', when: 'Requesting account type is Distributor', then: 'Deny the request', kind: 'deny' },
  { id: 'R2', name: 'Serial validation', when: 'Serial matches the inMusic format and a known product ID', then: 'Derive product, brand and build date', kind: 'check' },
  { id: 'R3', name: 'Proof of purchase', when: 'A proof of purchase file is attached', then: 'Pass', kind: 'check' },
  { id: 'R4', name: 'Warranty window', when: 'Purchase date within 12 months (US, CA, JP, AU) or 24 months (UK, EU); no purchase date: build date + warranty + 3 months', then: 'Warranty; otherwise Out of Warranty', kind: 'check' },
  { id: 'R5', name: 'Repair rights', when: 'Account has the Repair Rights toggle on and inMusic supplies the brand to it', then: 'Pass', kind: 'check' },
  { id: 'R6', name: 'Do Not Repair', when: 'Product is flagged DNR in the account territory', then: 'Send to the queue for a replace / credit decision', kind: 'check' },
  { id: 'R7', name: 'Recall', when: 'Product has an active recall notice', then: 'Approve and flag the recall on the RMA', kind: 'flag' },
  { id: 'R8', name: 'Work order', when: 'Work order requested is Repair (Replace, Credit and Estimate need an agent)', then: 'Pass', kind: 'check' },
  { id: 'R9', name: 'Routing', when: 'Return country / ZIP', then: 'US -> Reno; UK, IE -> Ash Vale; CA -> Canada 3P; DE, AT, CH -> Germany 3P; NL, BE, LU -> BENELUX 3P; ES, PT -> Spain 3P', kind: 'route' },
];

// ---------------------------------------------------------------- engineering wiki (Phase 2 preview)
export const WIKI = [
  { id: 'w1', title: 'ESD handling standard for all service benches', tags: ['Standard', 'All brands'], kind: 'doc', updated: daysAgoIso(40) },
  { id: 'w2', title: 'Firmware recovery mode - MPC family', tags: ['Akai Professional', 'Firmware'], kind: 'video', updated: daysAgoIso(15) },
  { id: 'w3', title: 'Jog wheel calibration - Denon DJ Prime series', tags: ['Denon DJ', 'Calibration'], kind: 'video', updated: daysAgoIso(22) },
  { id: 'w4', title: 'Soldering and rework quality guide', tags: ['Standard'], kind: 'doc', updated: daysAgoIso(90) },
  { id: 'w5', title: 'Battery handling and shipping (UN38.3)', tags: ['Compliance', 'Battery'], kind: 'doc', updated: daysAgoIso(60) },
];
