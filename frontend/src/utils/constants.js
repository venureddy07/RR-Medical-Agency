export const API_BASE_URL =
  import.meta.env.VITE_API_URL || "http://localhost:5000/api";

export const MEDICINE_CATEGORIES = [
  'All',
  'Analgesic / Antipyretic',
  'Antibiotic',
  'Cardiovascular',
  'Anti-diabetic',
  'Gastrointestinal',
  'Anti-allergic',
  'Analgesic / NSAID',
  'Respiratory',
  'Nutritional / Vitamin',
  'Hormonal',
  'Analgesic / Topical',
  'Neurological',
  'Nutritional / Electrolyte'
];

export const BUSINESS_TYPES = [
  'Medical Shop',
  'Pharmacy',
  'Hospital',
  'Agency'
];

export const ORDER_STATUSES = [
  'NEW',
  'ACCEPTED',
  'PROCESSING',
  'PACKED',
  'DISPATCHED',
  'DELIVERED',
  'REJECTED',
  'CANCELLED'
];
export default API_BASE_URL;

export const STAFF_ROLES = [
  'ADMIN',
  'ACCOUNTS_MANAGER',
  'INVENTORY_MANAGER',
  'ORDER_MANAGER',
  'DELIVERY_MANAGER'
];
