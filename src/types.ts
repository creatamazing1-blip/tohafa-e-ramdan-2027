export type Language = 'en' | 'hi';

export type DonationCategory = 'cash' | 'online';

export interface DonationRecord {
  id: string;
  donorName: string;
  amount: number;
  date: string;
  category: DonationCategory;
  description: string;
  isApproved: boolean;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ExpenseRecord {
  id: string;
  recipientName: string;
  amount: number;
  date: string;
  purpose: string;
  createdBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DonationFormValues {
  donorName: string;
  amount: string;
  date: string;
  category: DonationCategory;
  description: string;
  isApproved: boolean;
}

export interface ExpenseFormValues {
  recipientName: string;
  amount: string;
  date: string;
  purpose: string;
}

export const FUNDRAISING_TARGET = 100000;
export const ADMIN_BOOTSTRAP_EMAIL = 'creatamazing1@gmail.com';
export const DATE_REGEX = /^[0-9]{4}-[0-9]{2}-[0-9]{2}$/;
