export interface User {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  password_salt: string;
  role: 'Admin' | 'Agent' | 'Partner' | 'Client' | 'Customer';
  status: 'Active' | 'Pending' | 'Inactive';
  profile_image: string;
  phone?: string;
  pageAccess: string[];
  created_at: string;
  updated_at: string;
}

export interface Property {
  id: string;
  title: string;
  description: string;
  property_type: 'Residential' | 'Commercial' | 'Apartment' | 'Villa' | 'Plot';
  location: string;
  country?: string;
  city?: string;
  price: number;
  image: string;
  status: 'Active' | 'Pending' | 'Sold';
  address?: string;
  buy_rent?: 'Sale' | 'Rent';
  bedrooms?: string;
  bathrooms?: number;
  balcony?: 'Yes' | 'No';
  sqm?: number;
  area_sqft?: number;
  street?: string;
  furnishing_status?: 'Furnished' | 'Semi-Furnished' | 'Unfurnished';
  shopping?: string;
  masjid?: 'Near' | 'Far';
  payment?: string;
  gallery?: string[];
  created_by_user_id?: string | null;
  created_at: string;
  updated_at: string;
}

export type PropertyLocationKind = 'Country' | 'City';

export interface PropertyLocationCategory {
  id: string;
  kind: PropertyLocationKind;
  name: string;
  description: string;
  listingCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface Service {
  id: string;
  name: string;
  category: 'Education' | 'Consulting' | 'Import / Export' | 'Real Estate';
  description: string;
  image: string;
  status: 'Active' | 'Pending' | 'Inactive';
  features?: string[];
  created_at: string;
  updated_at: string;
}

export type EducationDegree = 'Certificate' | 'Bachelor' | 'Master' | 'PHD';

export interface EducationOpportunity {
  id: string;
  title: string;
  description: string;
  thumbnail: string;
  availableDegrees: EducationDegree[];
  universityUrl: string;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type HealthSpecialtyStatus = 'Active' | 'Inactive';

export interface HealthSpecialty {
  id: string;
  category: string;
  name: string;
  country: string;
  city: string;
  tagline: string;
  description: string;
  keyProcedures: string[];
  destinations: string[];
  image: string;
  status: HealthSpecialtyStatus;
  createdByUserId: string | null;
  createdAt: string;
  updatedAt: string;
}

export type QuotationStatus = 'Draft' | 'Sent' | 'Accepted' | 'Expired';
export type QuotationCurrency = 'USD' | 'EUR' | 'GBP' | 'TRY';

export interface QuotationItem {
  id: string;
  service: string;
  description: string;
  quantity: number;
  unitPrice: number;
}

export interface Quotation {
  id: string;
  quotationNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  quotationDate: string;
  validityDays: number;
  currency: QuotationCurrency;
  status: QuotationStatus;
  items: QuotationItem[];
  terms: string;
  notes: string;
  preparedBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface InvitationGuest {
  name: string;
  passportNumber: string;
  nationality: string;
}

export interface InvitationInput {
  letterDate: string;
  recipientSomali: string;
  recipientEnglish: string;
  guests: InvitationGuest[];
  signedBy: string;
}

export interface Invitation extends InvitationInput {
  id: string;
  invitationNumber: string;
  createdAt: string;
}

export type QuickPopupType = 'Right Sidebar' | 'Screen Modal';
export type QuickPopupDesign = 'Image' | 'Custom Content';
export type QuickPopupDisplayPage = 'Home' | 'Academic' | 'Courses' | 'Admissions' | 'News' | 'About Us' | 'Contact';
export type QuickPopupDelayUnit = 'Seconds' | 'Minutes';
export type QuickPopupRepeatUnit = 'Hours' | 'Days';
export type QuickPopupStatus = 'Active' | 'Inactive';

export interface QuickPopup {
  id: string;
  name: string;
  popupType: QuickPopupType;
  designType: QuickPopupDesign;
  image: string | null;
  destinationLink: string | null;
  title: string | null;
  body: string | null;
  footer: string | null;
  displayPage: QuickPopupDisplayPage;
  showAfterValue: number | null;
  showAfterUnit: QuickPopupDelayUnit | null;
  showAfterScroll: number | null;
  maximumDisplays: number;
  repeatEveryValue: number;
  repeatEveryUnit: QuickPopupRepeatUnit;
  status: QuickPopupStatus;
  createdAt: string;
  updatedAt: string;
}

export interface BlogPost {
  id: string;
  title: string;
  content: string;
  thumbnail: string;
  categories: string[];
  status: 'Published' | 'Draft';
  published_date: string;
  created_at: string;
  updated_at: string;
  author?: string;
  views?: number;
}

export interface Agency {
  id: string;
  userId: string | null;
  name: string;
  logo?: string;
  country: string;
  city: string;
  contactName: string;
  email: string;
  phone: string;
  website: string;
  address: string;
  verified: boolean;
  createdAt: string;
}

export type CustomerService = 'Health' | 'Education' | 'Real Estate' | 'Consulting';

export interface Customer {
  id: string;
  fullName: string;
  email: string;
  phone: string;
  country: string;
  city: string;
  service: CustomerService;
  serviceInfo: string;
  amount: number | null;
  receipt: string;
  createdByUserId: string | null;
  createdByName: string;
  createdByEmail: string;
  createdAt: string;
  updatedAt: string;
}

export type CommissionService = CustomerService;

export interface Commission {
  id: string;
  userId: string;
  userName: string;
  userEmail: string;
  service: CommissionService;
  percentage: number;
  createdAt: string;
  updatedAt: string;
}

export interface PaymentDetail {
  customerId: string;
  customerName: string;
  service: CommissionService;
  serviceInfo: string;
  serviceAmount: number;
  commissionPercentage: number;
  commissionAmount: number;
  registeredAt: string;
}

export interface AgencyPayment {
  id: string;
  userId: string;
  agencyName: string;
  agencyEmail: string;
  month: string;
  customerCount: number;
  serviceAmount: number;
  commissionAmount: number;
  details: PaymentDetail[];
}

export interface RoleDefinition {
  id: string;
  name: string;
  description: string;
  type: 'System' | 'Custom';
  pageAccess: string[];
  createdAt: string;
  updatedAt: string;
}

export interface Inquiry {
  id: string;
  type: 'Property' | 'Consulting' | 'Health' | 'Education' | 'Partner' | 'General';
  name: string;
  email: string;
  phone?: string;
  subject?: string;
  details: string;
  status: 'New' | 'In Progress' | 'Resolved' | 'Archived';
  created_at: string;
}

export const healthRecordDestinations = [
  'Turkey (Istanbul / Ankara)',
  'India (New Delhi / Mumbai)',
  'UAE (Dubai / Abu Dhabi)',
  'Germany / Europe',
  'Local Consultation (Somalia)',
] as const;

export const healthRecordUrgencies = [
  'Normal (Planning ahead)',
  'Urgent (Within 1 to 2 weeks)',
  'Emergency (Immediate medical evaluation)',
] as const;

export interface HealthRecordInput {
  id: string;
  patientName: string;
  phone: string;
  specialty: string;
  preferredDestination: typeof healthRecordDestinations[number];
  urgency: typeof healthRecordUrgencies[number];
  medicalNotes: string;
}

export interface HealthRecord extends HealthRecordInput {
  createdAt: string;
}

export interface ConsultingRecordInput {
  id: string;
  serviceId: string;
  fullName: string;
  phone: string;
  email: string;
  notes: string;
}

export interface ConsultingRecord extends ConsultingRecordInput {
  serviceName: string;
  createdAt: string;
}

export interface PropertyRecordInput {
  id: string;
  propertyId: string;
  fullName: string;
  phone: string;
  email: string;
  tourDate: string | null;
  notes: string;
}

export interface PropertyRecord extends PropertyRecordInput {
  propertyTitle: string;
  propertyLocation: string;
  createdAt: string;
}
export interface ShoppingProductCategory {
  id: string;
  name: string;
}

export interface ShoppingProductInput {
  name: string;
  categoryId: string;
  description: string;
  price: number;
  originalPrice?: number | null;
  stockQuantity: number;
  thumbnail?: string;
  gallery?: string[];
}

export interface ShoppingProduct extends Omit<ShoppingProductInput, 'thumbnail' | 'gallery'> {
  id: string;
  thumbnail: string | null;
  originalPrice: number | null;
}

export interface ShoppingCatalog {
  products: ShoppingProduct[];
  categories: ShoppingProductCategory[];
}

export interface PublicShopCatalog {
  products: (Omit<ShoppingProduct, 'stockQuantity'> & { inStock: boolean; availableQuantity: number })[];
  categories: ShoppingProductCategory[];
}

export type ShoppingOrderStatus = 'Pending' | 'Completed' | 'Cancelled';

export const shoppingPaymentStatuses = ['Paid', 'Pending', 'Rejected'] as const;
export type ShoppingPaymentStatus = (typeof shoppingPaymentStatuses)[number];

export interface ShoppingBillingTransaction {
  id: string;
  date: string;
  status: ShoppingPaymentStatus;
  amount: number;
  waafiReference?: string;
}

export type PaymentGateway =
  | { connected: false; provider: 'hormuud' }
  | {
    connected: true;
    provider: 'hormuud';
    merchantUid: string;
    apiUserId: string;
    apiKeyTail: string;
    isLive: boolean;
    verifiedAt: string | null;
    updatedAt: string;
  };

export interface PaymentGatewaySettings {
  gateway: PaymentGateway;
  ready: boolean;
  endpoints: { live: string; sandbox: string };
}

export interface PaymentGatewayInput {
  merchantUid: string;
  apiUserId: string;
  apiKey: string;
  isLive: boolean;
}

export interface PaymentGatewayTestResult {
  ok: boolean;
  unknown: boolean;
  state: string;
  message: string;
  transactionId: string | null;
  referenceId: string;
  gateway: PaymentGateway;
}

export interface ShoppingOrderInput {
  id: string;
  customerName: string;
  customerEmail: string;
  items: { productId: string; quantity: number }[];
}

export const mobileMoneyProviders = ['EVC Plus', 'ZAAD', 'Sahal'] as const;

export interface ShopCheckoutDetails {
  country: string;
  city: string;
  provider: (typeof mobileMoneyProviders)[number];
  phone: string;
}

export interface ShopCheckoutInput extends Omit<ShoppingOrderInput, 'customerEmail'> {
  billing: ShopCheckoutDetails;
  expectedTotalCents: number;
}

export interface ShopCheckoutReceipt extends Pick<ShoppingOrder, 'id' | 'status' | 'total'> {
  walletPayment?: 'AwaitingApproval' | 'VerificationPending' | 'Paid' | 'Rejected';
}

export interface ShoppingOrder {
  id: string;
  customerName: string;
  status: ShoppingOrderStatus;
  total: number;
  createdAt: string;
}

export interface ShoppingOrderDetails extends ShoppingOrder {
  customerEmail: string | null;
  checkout?: ShopCheckoutDetails;
  waafiPayment?: { reference: string; status: ShoppingPaymentStatus; canCancelAfterVerification: boolean };
  items: { productId: string; productName: string; quantity: number; unitPrice: number }[];
}

export interface ShoppingOrdersData {
  orders: ShoppingOrder[];
  products: Pick<ShoppingProduct, 'id' | 'name' | 'price' | 'stockQuantity'>[];
}

export interface ShoppingOrderNotification {
  id: number;
  orderId: string;
  type: 'OrderPlaced' | 'OrderCompleted';
  customerName?: string;
  createdAt: string;
  read: boolean;
}

export interface ShoppingOrderNotifications {
  notifications: ShoppingOrderNotification[];
  unreadCount: number;
}
