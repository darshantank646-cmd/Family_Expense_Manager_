import {
  ArrowRightLeft,
  Award,
  Baby,
  Banknote,
  BookOpen,
  Briefcase,
  Building,
  Building2,
  Bus,
  Car,
  Carrot,
  Coffee,
  Coins,
  CreditCard,
  Droplets,
  Dumbbell,
  Film,
  Flame,
  Fuel,
  Gift,
  GraduationCap,
  HandHelping,
  Heart,
  HeartHandshake,
  Home,
  Hospital,
  KeyRound,
  Landmark,
  Laptop,
  LucideIcon,
  Music,
  PartyPopper,
  Phone,
  PiggyBank,
  Pill,
  Plane,
  Receipt,
  RotateCcw,
  Scissors,
  Shield,
  ShieldCheck,
  Shirt,
  ShoppingBag,
  ShoppingBasket,
  Smartphone,
  Sparkles,
  Stethoscope,
  Store,
  Tag,
  TrendingUp,
  Users,
  Utensils,
  Wallet,
  Wifi,
  Wrench,
  Zap,
} from 'lucide-react';
import { AccountType, Category } from '../types';

export const ICON_REGISTRY: Record<string, LucideIcon> = {
  Utensils,
  ShoppingBasket,
  Carrot,
  Home,
  Building2,
  Zap,
  Droplets,
  Flame,
  Wifi,
  Landmark,
  Building,
  Wrench,
  HandHelping,
  Bus,
  Fuel,
  Car,
  ShieldCheck,
  Hospital,
  Pill,
  Stethoscope,
  GraduationCap,
  BookOpen,
  Shirt,
  ShoppingBag,
  Film,
  Users,
  Sparkles,
  Gift,
  HeartHandshake,
  PartyPopper,
  Plane,
  Baby,
  Scissors,
  Shield,
  Receipt,
  Briefcase,
  Store,
  KeyRound,
  TrendingUp,
  Award,
  RotateCcw,
  Wallet,
  ArrowRightLeft,
  Banknote,
  PiggyBank,
  Smartphone,
  CreditCard,
  Tag,
  Coffee,
  Coins,
  Laptop,
  Phone,
  Music,
  Dumbbell,
  Heart,
};

export const DEFAULT_CATEGORY_ICONS: Record<string, string> = {
  // 35 Expense categories
  'Food & Dining': 'Utensils',
  Grocery: 'ShoppingBasket',
  'Milk & Vegetables': 'Carrot',
  Household: 'Home',
  'Rent & EMI': 'Building2',
  'Light Bill (Electricity)': 'Zap',
  'Water Bill': 'Droplets',
  'Gas Cylinder': 'Flame',
  'Mobile & Internet': 'Wifi',
  'Vera Bill (Property Tax)': 'Landmark',
  'Society Maintenance': 'Building',
  'Home Repairs': 'Wrench',
  'Household Help': 'HandHelping',
  Transportation: 'Bus',
  Fuel: 'Fuel',
  'Vehicle Service & Repair': 'Car',
  'Vehicle Insurance': 'ShieldCheck',
  Hospital: 'Hospital',
  Medicine: 'Pill',
  'Doctor & Tests': 'Stethoscope',
  'School Fees': 'GraduationCap',
  Tuition: 'BookOpen',
  Clothing: 'Shirt',
  Shopping: 'ShoppingBag',
  Entertainment: 'Film',
  'Social Life': 'Users',
  'Vyavhar (Weddings & Functions)': 'Sparkles',
  Gifts: 'Gift',
  'Puja & Donations': 'HeartHandshake',
  Festivals: 'PartyPopper',
  Travel: 'Plane',
  Kids: 'Baby',
  'Beauty & Personal Care': 'Scissors',
  Insurance: 'Shield',
  'Other Expense': 'Receipt',

  // 8 Income categories
  Salary: 'Briefcase',
  'Business Income': 'Store',
  'Rent Received': 'KeyRound',
  'Interest & Dividends': 'TrendingUp',
  Bonus: 'Award',
  'Gifts Received': 'Gift',
  Refund: 'RotateCcw',
  'Other Income': 'Wallet',

  // Transfer
  Transfer: 'ArrowRightLeft',
};

export const ACCOUNT_TYPE_ICONS: Record<AccountType, string> = {
  Cash: 'Banknote',
  Bank: 'Landmark',
  Savings: 'PiggyBank',
  Wallet: 'Smartphone',
  'Credit Card': 'CreditCard',
  Fund: 'HeartHandshake',
  Other: 'Wallet',
};

export const ICON_PICKER_OPTIONS: Array<{ name: string; label: string }> = [
  { name: 'Utensils', label: 'Dining' },
  { name: 'ShoppingBasket', label: 'Grocery' },
  { name: 'Carrot', label: 'Vegetables' },
  { name: 'Coffee', label: 'Cafe' },
  { name: 'Home', label: 'Home' },
  { name: 'Building2', label: 'Rent / EMI' },
  { name: 'Building', label: 'Society' },
  { name: 'Zap', label: 'Electricity' },
  { name: 'Droplets', label: 'Water' },
  { name: 'Flame', label: 'Gas' },
  { name: 'Wifi', label: 'Internet' },
  { name: 'Phone', label: 'Phone' },
  { name: 'Landmark', label: 'Bank / Tax' },
  { name: 'Wrench', label: 'Repairs' },
  { name: 'HandHelping', label: 'Help' },
  { name: 'Bus', label: 'Transit' },
  { name: 'Fuel', label: 'Fuel' },
  { name: 'Car', label: 'Vehicle' },
  { name: 'Plane', label: 'Travel' },
  { name: 'Hospital', label: 'Hospital' },
  { name: 'Pill', label: 'Medicine' },
  { name: 'Stethoscope', label: 'Doctor' },
  { name: 'GraduationCap', label: 'School' },
  { name: 'BookOpen', label: 'Tuition' },
  { name: 'Shirt', label: 'Clothing' },
  { name: 'ShoppingBag', label: 'Shopping' },
  { name: 'Film', label: 'Movies' },
  { name: 'Music', label: 'Music' },
  { name: 'Users', label: 'Social' },
  { name: 'Sparkles', label: 'Functions' },
  { name: 'Gift', label: 'Gifts' },
  { name: 'HeartHandshake', label: 'Donations' },
  { name: 'PartyPopper', label: 'Festivals' },
  { name: 'Baby', label: 'Kids' },
  { name: 'Scissors', label: 'Personal Care' },
  { name: 'Dumbbell', label: 'Fitness' },
  { name: 'Heart', label: 'Health' },
  { name: 'ShieldCheck', label: 'Vehicle Ins.' },
  { name: 'Shield', label: 'Insurance' },
  { name: 'Laptop', label: 'Tech' },
  { name: 'Briefcase', label: 'Salary' },
  { name: 'Store', label: 'Business' },
  { name: 'KeyRound', label: 'Rent Income' },
  { name: 'TrendingUp', label: 'Investments' },
  { name: 'Award', label: 'Bonus' },
  { name: 'RotateCcw', label: 'Refund' },
  { name: 'Coins', label: 'Savings' },
  { name: 'Wallet', label: 'Wallet' },
  { name: 'Receipt', label: 'Receipt' },
  { name: 'Tag', label: 'General' },
];

export function getDefaultCategoryIcon(name: string, type?: 'Income' | 'Expense' | 'Transfer'): string {
  if (DEFAULT_CATEGORY_ICONS[name]) {
    return DEFAULT_CATEGORY_ICONS[name];
  }
  if (type === 'Income') return 'Wallet';
  if (type === 'Transfer') return 'ArrowRightLeft';
  return 'Receipt';
}

export function getIconComponent(iconName?: string, fallbackName = 'Tag'): LucideIcon {
  if (iconName && ICON_REGISTRY[iconName]) {
    return ICON_REGISTRY[iconName];
  }
  return ICON_REGISTRY[fallbackName] || Tag;
}

export function resolveCategoryIcon(
  categoryName: string,
  categories?: Category[],
  type?: 'Income' | 'Expense' | 'Transfer'
): LucideIcon {
  if (type === 'Transfer' || categoryName === 'Transfer') {
    return ArrowRightLeft;
  }
  const match = categories?.find(
    (c) => c.name === categoryName && (!type || c.type === type)
  );
  const iconName = match?.icon || getDefaultCategoryIcon(categoryName, type);
  return getIconComponent(iconName, type === 'Income' ? 'Wallet' : 'Receipt');
}

export function resolveAccountIcon(type: AccountType): LucideIcon {
  const iconName = ACCOUNT_TYPE_ICONS[type] || 'Wallet';
  return getIconComponent(iconName, 'Wallet');
}
