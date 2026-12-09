// Country flavour for the sample data: names, shops, cities, vehicles, tax and prices.
// Prices are written in the pack's base currency and converted to whatever currency the user chose.

// Approximate units per US dollar. Only used to make sample prices look plausible.
const PER_USD = {
  USD: 1, INR: 84, EUR: 0.92, GBP: 0.79, AED: 3.67, SAR: 3.75, QAR: 3.64, KWD: 0.31, OMR: 0.385, BHD: 0.376, SGD: 1.34, MYR: 4.5,
  AUD: 1.52, NZD: 1.68, CAD: 1.37, NPR: 134, LKR: 300, BDT: 120, PKR: 280, ZAR: 18, KES: 129, NGN: 1550, JPY: 150, CNY: 7.2,
  HKD: 7.8, CHF: 0.88, SEK: 10.5, NOK: 10.8, DKK: 6.9, THB: 35, IDR: 15800, PHP: 57,
};

/** Round a converted amount to a shop-like price: 959.3 → 959, 3962 → 3999-ish, 119850 → 120000. */
function nice(n) {
  if (n < 20) return Math.max(1, Math.round(n));
  const m = 10 ** (Math.floor(Math.log10(n)) - 1);
  const v = Math.round(n / m) * m;
  return v < 10000 ? v - 1 : v;
}
export function convert(amount, from, to) {
  if (from === to || !PER_USD[from] || !PER_USD[to]) return amount;
  return nice((amount / PER_USD[from]) * PER_USD[to]);
}

// Base prices in USD for the international packs (services and repairs are scaled by `labour`).
const USD_PRICES = {
  phone: 799, laptop: 699, washer: 649, ac: 899, ew: 149, drill: 89, audio: 399, car: 23000, scooter: 1400,
  kitchen: 99, cooktop: 109, mattress: 799, service1: 90, service2: 120, service3: 99, vehicleService: 180, repair: 85,
};

const GENERIC = {
  base: 'USD', prices: USD_PRICES, labour: 1,
  people: ['Alex Morgan', 'Sam Taylor', 'Jamie Lee'], shop: 'QuickFix Repairs', trip: 'the conference',
  city: 'Springfield', areas: ['Main Street', 'Market Square', 'Riverside', 'Old Town', 'Station Road', 'Hill View'],
  stores: { phone: 'City Electronics', laptop: 'Dell.com', washer: 'HomeMart', ac: 'Cool Air Store', online: 'Online store', audio: 'Sony Store', kitchen: 'HomeMart', cookware: 'HomeMart', mattress: 'IKEA' },
  ac: { name: 'Daikin split AC', brand: 'Daikin', model: '1.5 Ton Inverter · FTKF50' },
  kitchen: { name: 'Philips blender', brand: 'Philips', model: 'HR3760 · 800W' },
  cooktop: { name: 'Philips air fryer', brand: 'Philips', model: 'HD9252 · 4.1 L', issue: 'Not heating — error E1' },
  mattress: { brand: 'IKEA', model: 'Valevåg · Queen' },
  vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 1.8 Hybrid', plate: 'ABC 4821', check: 'Registration renewal', checkDoc: 'Registration', insurer: 'Car insurer', serviceTitle: 'Car service' },
  tax: { label: 'Tax', rate: 0 }, pay: 'Paid by card', taxId: () => '',
};

const G = {
  IN: {
    base: 'INR', labour: 1,
    prices: { phone: 79900, laptop: 62490, washer: 32990, ac: 41990, ew: 2499, drill: 3299, audio: 29990, scooter: 82000, kitchen: 4499, cooktop: 2799, mattress: 12999, service1: 650, service2: 1200, service3: 799, vehicleService: 1450, repair: 450 },
    people: ['Arjun Mehta', 'Rahul Sharma', 'Priya Nair'], shop: 'Sharma Electronics', trip: 'Delhi',
    city: 'Bengaluru', areas: ['Koramangala', 'Jayanagar', 'HSR Layout', 'Whitefield', 'MG Road', 'BTM 2nd Stage', 'Bannerghatta Road', 'Banashankari'],
    stores: { phone: 'Croma', laptop: 'Dell Exclusive Store', washer: 'Reliance Digital', ac: 'Vijay Sales', online: 'Amazon.in', audio: 'Sony Center', kitchen: 'More Megastore', cookware: 'Prestige Xclusive', mattress: 'Wakefit.co' },
    ac: { name: 'Voltas 1.5T split AC', brand: 'Voltas', model: '1.5 Ton 3 Star Inverter · 183V' },
    kitchen: { name: 'Philips mixer grinder', brand: 'Philips', model: 'HL7756 · 750W' },
    cooktop: { name: 'Prestige induction cooktop', brand: 'Prestige', model: 'PIC 20 · 1600W', issue: 'Not heating — error E1' },
    mattress: { brand: 'Wakefit', model: 'Orthopaedic · Queen · 6 inch' },
    vehicle: { kind: 'scooter', name: 'Honda Activa 6G', brand: 'Honda', model: 'Activa 6G DLX', plate: 'KA 03 MX 4821', check: 'PUC certificate', checkDoc: 'PUC', regDoc: 'RC', insurer: 'ICICI Lombard', serviceTitle: 'Scooter service', policyNo: '3005/2W/284471' },
    tax: { label: 'GST', rate: 18, split: ['CGST 9%', 'SGST 9%'] }, pay: 'Paid by UPI',
    taxId: (i) => ['29AABCI1234F1Z5', '29AAACD1234K1Z2', '29AABCR5678M1Z9', '29AAACV4321P1Z1', '29AAICA3918J1ZE', '29AAACS2468Q1Z3', '29AAFFS7788L1Z6', '29AAECM5566R1Z2', '29AABCT2233H1Z4', '29AABCW1122N1Z8', '27AAACV0001A1Z9'][i % 11],
    phones: ['+919845012345', '+919876543210', '+919812345678'],
    tolls: ['080 4567 8901', '1800 425 4026', '1800 315 9999', '1800 266 4555', '1800 266 1400', '1800 103 7799', '080 2668 1122', '98450 22113', '1800 102 2122'],
  },
  NA: { labour: 1, pay: 'Paid by card', tax: { label: 'Sales tax', rate: 8 }, mattress: { brand: 'Casper', model: 'Original · Queen' },
    stores: { phone: 'Best Buy', laptop: 'Dell.com', washer: 'Home Depot', ac: "Lowe's", online: 'Amazon.com', audio: 'Best Buy', kitchen: 'Target', cookware: 'Walmart', mattress: 'Casper.com' },
    ac: { name: 'LG window air conditioner', brand: 'LG', model: 'LW8016ER · 8,000 BTU' } },
  UKI: { labour: 1, pay: 'Paid by card', tax: { label: 'VAT', rate: 20 }, mattress: { brand: 'Emma', model: 'Original · King' },
    stores: { phone: 'Currys', laptop: 'Dell.co.uk', washer: 'AO.com', ac: 'John Lewis', online: 'Amazon.co.uk', audio: 'John Lewis', kitchen: 'Argos', cookware: 'Argos', mattress: 'Emma' },
    ac: { name: 'De’Longhi portable air conditioner', brand: 'De’Longhi', model: 'Pinguino PAC EX100' },
    vehicle: { kind: 'car', name: 'Ford Fiesta', brand: 'Ford', model: 'Fiesta 1.0 EcoBoost', plate: 'AB12 CDE', check: 'MOT test', checkDoc: 'Inspection', insurer: 'Aviva', serviceTitle: 'Car service' } },
  GULF: { labour: 1, pay: 'Paid by card', tax: { label: 'VAT', rate: 5 },
    stores: { phone: 'Sharaf DG', laptop: 'Dell.com', washer: 'Carrefour', ac: 'Sharaf DG', online: 'Amazon.ae', audio: 'Virgin Megastore', kitchen: 'Carrefour', cookware: 'Lulu Hypermarket', mattress: 'IKEA' },
    taxId: (i) => `1002345678${String(10003 + i * 7).padStart(5, '0')}` },
  EU: { labour: 1, pay: 'Paid by card', tax: { label: 'VAT', rate: 20 },
    vehicle: { kind: 'car', name: 'Volkswagen Golf', brand: 'Volkswagen', model: 'Golf 1.5 TSI', plate: 'B-LM 4821', check: 'Roadworthiness test', checkDoc: 'Inspection', insurer: 'Allianz', serviceTitle: 'Car service' } },
  ANZ: { labour: 1, pay: 'Paid by card', tax: { label: 'GST', rate: 10 }, mattress: { brand: 'Koala', model: 'Koala Mattress · Queen' },
    stores: { phone: 'JB Hi-Fi', laptop: 'Dell.com', washer: 'The Good Guys', ac: 'Harvey Norman', online: 'Bunnings', audio: 'JB Hi-Fi', kitchen: 'Kmart', cookware: 'Kmart', mattress: 'Koala.com' },
    taxId: (i) => `51 824 753 ${String(556 + i).padStart(3, '0')}` },
  SEA: { labour: 1, pay: 'Paid by card', tax: { label: 'GST', rate: 9 },
    stores: { phone: 'Challenger', laptop: 'Dell.com', washer: 'Courts', ac: 'Harvey Norman', online: 'Lazada', audio: 'Sony Store', kitchen: 'FairPrice', cookware: 'Courts', mattress: 'IKEA' } },
  SA: { labour: 0.4, pay: 'Paid in cash', tax: { label: 'VAT', rate: 13 },
    stores: { phone: 'Mobile World', laptop: 'Dell Store', washer: 'Singer', ac: 'Singer', online: 'Daraz', audio: 'Sony Store', kitchen: 'Singer', cookware: 'Daraz', mattress: 'Daraz' },
    mattress: { brand: 'Dura', model: 'Ortho foam · Queen' } },
  AF: { labour: 0.5, pay: 'Paid by card', tax: { label: 'VAT', rate: 15 } },
};

// Country-level details. `g` picks the group whose defaults apply.
const C = {
  IN: { g: 'IN' },
  US: { g: 'NA', people: ['Mike Johnson', 'Jake Miller', 'Emily Chen'], trip: 'Denver', city: 'Austin', areas: ['South Lamar', 'Downtown', 'The Domain', 'Round Rock', 'East Riverside', 'Mueller'],
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla LE Hybrid', plate: 'TX · KLM 4821', check: 'State inspection', checkDoc: 'Inspection', insurer: 'GEICO', serviceTitle: 'Car service' } },
  CA: { g: 'NA', people: ['Ryan Thompson', 'Noah Tremblay', 'Sarah Wilson'], trip: 'Vancouver', city: 'Toronto', areas: ['Yonge Street', 'Scarborough', 'Etobicoke', 'North York', 'Leslieville', 'Liberty Village'],
    tax: { label: 'HST', rate: 13 }, stores: { washer: 'Canadian Tire', ac: 'The Brick', online: 'Amazon.ca', cookware: 'Canadian Tire', mattress: 'Endy.com' }, mattress: { brand: 'Endy', model: 'Endy Mattress · Queen' },
    vehicle: { kind: 'car', name: 'Honda Civic', brand: 'Honda', model: 'Civic LX', plate: 'ON · CBDA 482', check: 'Registration renewal', checkDoc: 'Registration', insurer: 'Intact Insurance', serviceTitle: 'Car service' },
    taxId: (i) => `12345 678${i} RT0001` },
  GB: { g: 'UKI', people: ['Tom Harris', 'Jack Wilson', 'Emma Clarke'], trip: 'Edinburgh', city: 'Manchester', areas: ['Deansgate', 'Didsbury', 'Chorlton', 'Salford Quays', 'Ancoats', 'Stockport'],
    taxId: (i) => `GB${123456780 + i * 7}` },
  IE: { g: 'UKI', people: ['Conor Byrne', 'Seán Murphy', 'Aoife Kelly'], trip: 'Cork', city: 'Dublin', areas: ['Rathmines', 'Ballsbridge', 'Swords', 'Dún Laoghaire', 'Drumcondra', 'Tallaght'],
    tax: { label: 'VAT', rate: 23 }, stores: { washer: 'Harvey Norman', ac: 'Harvey Norman', kitchen: 'Argos', cookware: 'Harvey Norman' },
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 1.8 Hybrid', plate: '221-D-4821', check: 'NCT test', checkDoc: 'Inspection', insurer: 'FBD Insurance', serviceTitle: 'Car service' },
    taxId: (i) => `IE${6388047 + i}V` },
  AE: { g: 'GULF', people: ['Omar Haddad', 'Ahmed Al Mansoori', 'Fatima Khan'], trip: 'Muscat', city: 'Dubai', areas: ['Dubai Marina', 'Al Barsha', 'Deira', 'JLT', 'Mirdif', 'Business Bay'],
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 1.6 XLi', plate: 'Dubai A 48210', check: 'Mulkiya renewal', checkDoc: 'Registration', insurer: 'Orient Insurance', serviceTitle: 'Car service' } },
  SA: { g: 'GULF', people: ['Faisal Al Harbi', 'Khalid Al Qahtani', 'Noura Al Otaibi'], trip: 'Jeddah', city: 'Riyadh', areas: ['Al Olaya', 'Al Malqa', 'Al Nakheel', 'Al Sulimaniyah', 'Hittin', 'Al Yasmin'],
    tax: { label: 'VAT', rate: 15 }, stores: { phone: 'Extra', ac: 'Extra', online: 'Amazon.sa', audio: 'Jarir Bookstore', cookware: 'Panda' },
    vehicle: { kind: 'car', name: 'Toyota Camry', brand: 'Toyota', model: 'Camry 2.5 GLE', plate: 'ABJ 4821', check: 'Istimara renewal', checkDoc: 'Registration', insurer: 'Tawuniya', serviceTitle: 'Car service' },
    taxId: (i) => `3001234567${String(10003 + i).padStart(5, '0')}` },
  QA: { g: 'GULF', people: ['Yousef Al Kuwari', 'Ali Al Marri', 'Maryam Al Sulaiti'], trip: 'Dubai', city: 'Doha', areas: ['West Bay', 'The Pearl', 'Al Sadd', 'Al Waab', 'Lusail', 'Msheireb'],
    tax: { label: 'Tax', rate: 0 }, stores: { online: 'Noon.com' }, taxId: () => '',
    vehicle: { kind: 'car', name: 'Nissan Patrol', brand: 'Nissan', model: 'Patrol LE', plate: '482110', check: 'Istimara renewal', checkDoc: 'Registration', insurer: 'QIC', serviceTitle: 'Car service' } },
  KW: { g: 'GULF', people: ['Fahad Al Ajmi', 'Abdullah Al Mutairi', 'Sara Al Rashidi'], trip: 'Dubai', city: 'Kuwait City', areas: ['Salmiya', 'Hawally', 'Jabriya', 'Sharq', 'Mishref', 'Fintas'],
    tax: { label: 'Tax', rate: 0 }, stores: { phone: 'X-cite', ac: 'X-cite', online: 'Noon.com', audio: 'X-cite' }, taxId: () => '',
    vehicle: { kind: 'car', name: 'Toyota Land Cruiser', brand: 'Toyota', model: 'Land Cruiser GXR', plate: '12/48210', check: 'Daftar renewal', checkDoc: 'Registration', insurer: 'Gulf Insurance', serviceTitle: 'Car service' } },
  OM: { g: 'GULF', people: ['Salim Al Balushi', 'Hamed Al Harthy', 'Aisha Al Lawati'], trip: 'Dubai', city: 'Muscat', areas: ['Al Khuwair', 'Qurum', 'Ruwi', 'Al Mouj', 'Bawshar', 'Seeb'],
    stores: { online: 'Noon.com' }, taxId: (i) => `OM110000${String(4821 + i)}`,
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 2.0 XLi', plate: '4821 AB', check: 'Mulkiya renewal', checkDoc: 'Registration', insurer: 'Dhofar Insurance', serviceTitle: 'Car service' } },
  BH: { g: 'GULF', people: ['Ali Hasan', 'Mohamed Jassim', 'Zainab Ahmed'], trip: 'Dubai', city: 'Manama', areas: ['Seef', 'Juffair', 'Adliya', 'Riffa', 'Amwaj', 'Hidd'],
    tax: { label: 'VAT', rate: 10 }, stores: { online: 'Amazon.ae' }, taxId: (i) => `2000123456${String(10003 + i).padStart(5, '0')}`,
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 1.6 XLi', plate: '482110', check: 'Registration renewal', checkDoc: 'Registration', insurer: 'Bahrain National Insurance', serviceTitle: 'Car service' } },
  SG: { g: 'SEA', people: ['Marcus Tan', 'Wei Jie Lim', 'Priya Raj'], trip: 'Bangkok', city: 'Singapore', areas: ['Tampines', 'Jurong East', 'Bishan', 'Toa Payoh', 'Punggol', 'Clementi'],
    taxId: (i) => `M2-${String(1234567 + i)}-${'ABCDEFGHJK'[i % 10]}`,
    vehicle: { kind: 'car', name: 'Toyota Corolla Altis', brand: 'Toyota', model: 'Corolla Altis 1.8 Hybrid', plate: 'SKA 4821 G', check: 'Road tax renewal', checkDoc: 'Registration', insurer: 'Income Insurance', serviceTitle: 'Car service' } },
  MY: { g: 'SEA', people: ['Hafiz Rahman', 'Jason Wong', 'Nurul Aina'], trip: 'Penang', city: 'Kuala Lumpur', areas: ['Bangsar', 'Mont Kiara', 'Cheras', 'Petaling Jaya', 'Subang Jaya', 'Setapak'],
    tax: { label: 'SST', rate: 8 }, stores: { phone: 'Senheng', washer: 'Harvey Norman', online: 'Shopee', kitchen: 'AEON', cookware: 'AEON' }, labour: 0.6,
    taxId: (i) => `W10-1808-${String(32000123 + i)}`,
    vehicle: { kind: 'motorbike', name: 'Honda Wave 125', brand: 'Honda', model: 'Wave 125i', plate: 'WXY 4821', check: 'Road tax renewal', checkDoc: 'Registration', insurer: 'Etiqa', serviceTitle: 'Motorbike service' } },
  AU: { g: 'ANZ', people: ['Liam Smith', 'Jack Taylor', 'Chloe Brown'], trip: 'Melbourne', city: 'Sydney', areas: ['Parramatta', 'Bondi', 'Chatswood', 'Newtown', 'Ryde', 'Penrith'],
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla Ascent Sport Hybrid', plate: 'NSW · ABC12D', check: 'Rego renewal', checkDoc: 'Registration', insurer: 'NRMA Insurance', serviceTitle: 'Car service' } },
  NZ: { g: 'ANZ', people: ['Liam Walker', 'Jack Ngata', 'Olivia Wilson'], trip: 'Queenstown', city: 'Auckland', areas: ['Ponsonby', 'Mt Eden', 'Newmarket', 'Takapuna', 'Remuera', 'Albany'],
    tax: { label: 'GST', rate: 15 }, stores: { washer: 'Noel Leeming', ac: 'Noel Leeming', online: 'Mitre 10' }, taxId: (i) => `123-456-${String(789 + i)}`,
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla GX Hybrid', plate: 'LMN482', check: 'WOF check', checkDoc: 'Inspection', insurer: 'AA Insurance', serviceTitle: 'Car service' } },
  NP: { g: 'SA', people: ['Bikash Thapa', 'Aarav Shrestha', 'Sita Gurung'], trip: 'Pokhara', city: 'Kathmandu', areas: ['Thamel', 'Baneshwor', 'Lalitpur', 'Bhaktapur', 'Maharajgunj', 'Koteshwor'],
    taxId: (i) => `${601234567 + i}`,
    vehicle: { kind: 'scooter', name: 'Honda Dio', brand: 'Honda', model: 'Dio 110', plate: 'Ba 12 Pa 4821', check: 'Bluebook renewal', checkDoc: 'Registration', insurer: 'Shikhar Insurance', serviceTitle: 'Scooter service' } },
  LK: { g: 'SA', people: ['Nuwan Perera', 'Kasun Fernando', 'Nimali Silva'], trip: 'Kandy', city: 'Colombo', areas: ['Kollupitiya', 'Bambalapitiya', 'Nugegoda', 'Dehiwala', 'Rajagiriya', 'Wellawatte'],
    tax: { label: 'VAT', rate: 18 }, stores: { washer: 'Abans', ac: 'Abans', kitchen: 'Singer' }, taxId: (i) => `${114567890 + i}-7000`,
    vehicle: { kind: 'scooter', name: 'Honda Dio', brand: 'Honda', model: 'Dio 110', plate: 'WP BHK-4821', check: 'Revenue licence', checkDoc: 'Registration', insurer: 'Ceylinco Insurance', serviceTitle: 'Scooter service' } },
  BD: { g: 'SA', people: ['Tanvir Ahmed', 'Rahim Uddin', 'Nusrat Jahan'], trip: 'Cox’s Bazar', city: 'Dhaka', areas: ['Gulshan', 'Dhanmondi', 'Banani', 'Uttara', 'Mirpur', 'Mohammadpur'],
    tax: { label: 'VAT', rate: 15 }, stores: { washer: 'Walton Plaza', ac: 'Walton Plaza' }, taxId: (i) => `${'0012345' + (67 + i)}-0101`,
    vehicle: { kind: 'motorbike', name: 'Yamaha FZS', brand: 'Yamaha', model: 'FZS V3', plate: 'Dhaka Metro-La 48-2110', check: 'Fitness & tax token', checkDoc: 'Registration', insurer: 'Green Delta Insurance', serviceTitle: 'Bike service' } },
  PK: { g: 'SA', people: ['Usman Tariq', 'Ali Khan', 'Ayesha Malik'], trip: 'Islamabad', city: 'Lahore', areas: ['Gulberg', 'DHA', 'Johar Town', 'Model Town', 'Bahria Town', 'Cantt'],
    tax: { label: 'GST', rate: 18 }, stores: { washer: 'Dawlance Store', ac: 'Dawlance Store' }, taxId: (i) => `${'3520' + (1234567 + i)}`,
    vehicle: { kind: 'motorbike', name: 'Honda CD 70', brand: 'Honda', model: 'CD 70', plate: 'LEB-21-4821', check: 'Token tax', checkDoc: 'Registration', insurer: 'EFU General Insurance', serviceTitle: 'Bike service' } },
  ZA: { g: 'AF', people: ['Sipho Ndlovu', 'Thabo Mokoena', 'Lerato Khumalo'], trip: 'Cape Town', city: 'Johannesburg', areas: ['Sandton', 'Rosebank', 'Randburg', 'Fourways', 'Soweto', 'Midrand'],
    stores: { phone: 'Incredible Connection', laptop: 'Dell.com', washer: 'Game', ac: 'Makro', online: 'Takealot', audio: 'Incredible Connection', kitchen: 'Game', cookware: 'Makro', mattress: 'Sleepmasters' },
    mattress: { brand: 'Sealy', model: 'Posturepedic · Queen' }, taxId: (i) => `${4123456780 + i}`,
    vehicle: { kind: 'car', name: 'Toyota Corolla Cross', brand: 'Toyota', model: 'Corolla Cross 1.8 XS', plate: 'GP · CA 482-109', check: 'Licence disc renewal', checkDoc: 'Registration', insurer: 'Santam', serviceTitle: 'Car service' } },
  KE: { g: 'AF', people: ['Brian Otieno', 'Kevin Mwangi', 'Faith Wanjiru'], trip: 'Mombasa', city: 'Nairobi', areas: ['Westlands', 'Kilimani', 'Karen', 'Lavington', 'Kileleshwa', 'Parklands'],
    tax: { label: 'VAT', rate: 16 }, stores: { phone: 'Safaricom Shop', laptop: 'Dell Store', washer: 'Hotpoint', ac: 'Hotpoint', online: 'Jumia', audio: 'Hotpoint', kitchen: 'Carrefour', cookware: 'Naivas', mattress: 'Jumia' },
    mattress: { brand: 'Vitafoam', model: 'Orthopaedic · Queen' }, taxId: (i) => `P05${1234567 + i}K`,
    vehicle: { kind: 'car', name: 'Toyota Axio', brand: 'Toyota', model: 'Axio 1.5 G', plate: 'KDA 482B', check: 'Vehicle inspection', checkDoc: 'Inspection', insurer: 'Jubilee Insurance', serviceTitle: 'Car service' } },
  NG: { g: 'AF', people: ['Tunde Adeyemi', 'Chinedu Okafor', 'Amaka Eze'], trip: 'Abuja', city: 'Lagos', areas: ['Ikeja', 'Lekki', 'Victoria Island', 'Yaba', 'Surulere', 'Ajah'],
    tax: { label: 'VAT', rate: 7.5 }, stores: { phone: 'Slot', laptop: 'Dell Store', washer: 'Fouani', ac: 'Fouani', online: 'Jumia', audio: 'Slot', kitchen: 'Shoprite', cookware: 'Jumia', mattress: 'Jumia' },
    mattress: { brand: 'Vitafoam', model: 'Grand Orthopaedic · Queen' }, taxId: (i) => `${12345678 + i}-0001`,
    vehicle: { kind: 'car', name: 'Toyota Corolla', brand: 'Toyota', model: 'Corolla 1.8 LE', plate: 'LSD 482 AB', check: 'Vehicle licence renewal', checkDoc: 'Registration', insurer: 'AXA Mansard', serviceTitle: 'Car service' } },
  DE: { g: 'EU', people: ['Jonas Becker', 'Lukas Müller', 'Anna Schmidt'], trip: 'Munich', city: 'Berlin', areas: ['Prenzlauer Berg', 'Kreuzberg', 'Charlottenburg', 'Friedrichshain', 'Neukölln', 'Mitte'],
    tax: { label: 'MwSt.', rate: 19 }, stores: { phone: 'MediaMarkt', laptop: 'Dell.de', washer: 'Saturn', ac: 'MediaMarkt', online: 'Bauhaus', audio: 'Saturn', kitchen: 'MediaMarkt', cookware: 'Saturn', mattress: 'IKEA' },
    ac: { name: 'De’Longhi portable air conditioner', brand: 'De’Longhi', model: 'Pinguino PAC EL98' }, taxId: (i) => `DE${123456780 + i * 7}`,
    vehicle: { kind: 'car', name: 'Volkswagen Golf', brand: 'Volkswagen', model: 'Golf 1.5 TSI', plate: 'B-LM 4821', check: 'TÜV inspection', checkDoc: 'Inspection', insurer: 'Allianz', serviceTitle: 'Car service' } },
  FR: { g: 'EU', people: ['Hugo Martin', 'Lucas Bernard', 'Chloé Dubois'], trip: 'Lyon', city: 'Paris', areas: ['Le Marais', 'Montmartre', 'Bastille', 'Batignolles', 'Belleville', 'Saint-Germain'],
    stores: { phone: 'Fnac', laptop: 'Dell.fr', washer: 'Darty', ac: 'Boulanger', online: 'Leroy Merlin', audio: 'Fnac', kitchen: 'Darty', cookware: 'Boulanger', mattress: 'IKEA' },
    ac: { name: 'De’Longhi portable air conditioner', brand: 'De’Longhi', model: 'Pinguino PAC EL98' }, taxId: (i) => `FR${40123456780 + i}`,
    vehicle: { kind: 'car', name: 'Renault Clio', brand: 'Renault', model: 'Clio TCe 90', plate: 'AB-482-CD', check: 'Contrôle technique', checkDoc: 'Inspection', insurer: 'AXA', serviceTitle: 'Car service' } },
  NL: { g: 'EU', people: ['Daan de Vries', 'Sem Jansen', 'Emma Bakker'], trip: 'Rotterdam', city: 'Amsterdam', areas: ['De Pijp', 'Jordaan', 'Oost', 'Noord', 'Zuid', 'Westerpark'],
    tax: { label: 'BTW', rate: 21 }, stores: { phone: 'Coolblue', laptop: 'Dell.nl', washer: 'Coolblue', ac: 'MediaMarkt', online: 'Gamma', audio: 'Coolblue', kitchen: 'Blokker', cookware: 'Bol.com', mattress: 'IKEA' },
    taxId: (i) => `NL${123456780 + i}B01`,
    vehicle: { kind: 'car', name: 'Volkswagen Polo', brand: 'Volkswagen', model: 'Polo 1.0 TSI', plate: 'GH-482-K', check: 'APK inspection', checkDoc: 'Inspection', insurer: 'Centraal Beheer', serviceTitle: 'Car service' } },
  IT: { g: 'EU', people: ['Marco Rossi', 'Luca Bianchi', 'Giulia Romano'], trip: 'Rome', city: 'Milan', areas: ['Brera', 'Navigli', 'Porta Romana', 'Isola', 'Città Studi', 'Lambrate'],
    tax: { label: 'IVA', rate: 22 }, stores: { phone: 'Unieuro', laptop: 'Dell.it', washer: 'MediaWorld', ac: 'Unieuro', online: 'Leroy Merlin', audio: 'MediaWorld', kitchen: 'Unieuro', cookware: 'MediaWorld', mattress: 'IKEA' },
    taxId: (i) => `IT${12345678900 + i}`,
    vehicle: { kind: 'car', name: 'Fiat Panda', brand: 'Fiat', model: 'Panda 1.0 Hybrid', plate: 'GA 482 BC', check: 'Revisione', checkDoc: 'Inspection', insurer: 'Generali', serviceTitle: 'Car service' } },
  ES: { g: 'EU', people: ['Pablo García', 'Javier López', 'Lucía Martínez'], trip: 'Barcelona', city: 'Madrid', areas: ['Malasaña', 'Chamberí', 'Salamanca', 'Lavapiés', 'Retiro', 'Chamartín'],
    tax: { label: 'IVA', rate: 21 }, stores: { phone: 'MediaMarkt', laptop: 'Dell.es', washer: 'El Corte Inglés', ac: 'Leroy Merlin', online: 'Leroy Merlin', audio: 'Fnac', kitchen: 'El Corte Inglés', cookware: 'MediaMarkt', mattress: 'IKEA' },
    taxId: (i) => `ESB${12345670 + i}`,
    vehicle: { kind: 'car', name: 'SEAT Ibiza', brand: 'SEAT', model: 'Ibiza 1.0 TSI', plate: '4821 LMN', check: 'ITV inspection', checkDoc: 'Inspection', insurer: 'Mapfre', serviceTitle: 'Car service' } },
  JP: { people: ['Haruto Sato', 'Yuto Suzuki', 'Yui Takahashi'], trip: 'Osaka', city: 'Tokyo', areas: ['Shibuya', 'Shinjuku', 'Setagaya', 'Nakano', 'Meguro', 'Akihabara'],
    tax: { label: 'Consumption tax', rate: 10 }, shop: 'Denki Repair Shop',
    stores: { phone: 'Bic Camera', laptop: 'Dell.co.jp', washer: 'Yamada Denki', ac: 'Yodobashi Camera', online: 'Amazon.co.jp', audio: 'Sony Store', kitchen: 'Bic Camera', cookware: 'Yamada Denki', mattress: 'Nitori' },
    mattress: { brand: 'Nitori', model: 'N-Sleep · Semi-double' }, ac: { name: 'Daikin room air conditioner', brand: 'Daikin', model: 'Risora S40' },
    taxId: (i) => `T${1234567890120 + i}`,
    vehicle: { kind: 'car', name: 'Toyota Prius', brand: 'Toyota', model: 'Prius Z', plate: 'Shinagawa 500 A 48-21', check: 'Shaken inspection', checkDoc: 'Inspection', insurer: 'Tokio Marine', serviceTitle: 'Car service' } },
};

/** The merged sample pack for a country (unknown countries get the generic pack). */
export function samplePack(code) {
  const c = C[code] || {};
  const g = G[c.g] || {};
  const merge = (k) => ({ ...GENERIC[k], ...(g[k] || {}), ...(c[k] || {}) });
  return {
    ...GENERIC, ...g, ...c,
    stores: merge('stores'), tax: { ...GENERIC.tax, ...(g.tax || {}), ...(c.tax || {}) },
    prices: g.prices || GENERIC.prices,
  };
}
export const SAMPLE_COUNTRIES = Object.keys(C);
