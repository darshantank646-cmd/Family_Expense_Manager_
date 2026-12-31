import { LucideIcon } from 'lucide-react';
import { Category } from '../types';
import { getIconComponent } from './icons';

export interface SubCategoryOption {
  name: string;
  iconName: string;
}

/**
 * Thoughtful default subcategories tailored for everyday Indian family expenses & income.
 * Users can also add or remove custom subcategories for any category in Settings/Categories.
 */
const DEFAULT_SUB_CATEGORIES: Record<string, SubCategoryOption[]> = {
  'Food & Dining': [
    { name: 'Hotel / Restaurant', iconName: 'Utensils' },
    { name: 'Tea & Snacks', iconName: 'Coffee' },
    { name: 'Online Food Order', iconName: 'ShoppingBag' },
    { name: 'Sweets & Bakery', iconName: 'Sparkles' },
    { name: 'Tiffin / Lunch', iconName: 'ShoppingBasket' },
  ],
  Grocery: [
    { name: 'Supermarket / D-Mart', iconName: 'ShoppingBag' },
    { name: 'Kirana Store', iconName: 'ShoppingBasket' },
    { name: 'Oil & Spices', iconName: 'Flame' },
    { name: 'Grains & Flour', iconName: 'Home' },
    { name: 'Dry Fruits', iconName: 'Sparkles' },
  ],
  'Milk & Vegetables': [
    { name: 'Daily Milk', iconName: 'Droplets' },
    { name: 'Fresh Vegetables', iconName: 'Carrot' },
    { name: 'Fruits', iconName: 'Carrot' },
    { name: 'Paneer / Curd', iconName: 'ShoppingBasket' },
  ],
  Household: [
    { name: 'Cleaning Supplies', iconName: 'Sparkles' },
    { name: 'Kitchen Items', iconName: 'Utensils' },
    { name: 'Water Bottles', iconName: 'Droplets' },
    { name: 'Daily Essentials', iconName: 'Home' },
  ],
  'Rent & EMI': [
    { name: 'House Rent', iconName: 'Home' },
    { name: 'Home Loan EMI', iconName: 'Building2' },
    { name: 'Car / Bike EMI', iconName: 'Car' },
    { name: 'Other EMI', iconName: 'Landmark' },
  ],
  'Mobile & Internet': [
    { name: 'Mobile Recharge', iconName: 'Smartphone' },
    { name: 'Wi-Fi / Broadband', iconName: 'Wifi' },
    { name: 'DTH / TV', iconName: 'Film' },
  ],
  'Home Repairs': [
    { name: 'Electrician', iconName: 'Zap' },
    { name: 'Plumber', iconName: 'Droplets' },
    { name: 'Carpenter / Paint', iconName: 'Wrench' },
    { name: 'Appliance Repair', iconName: 'Wrench' },
  ],
  'Household Help': [
    { name: 'Maid / Cleaning', iconName: 'HandHelping' },
    { name: 'Cook', iconName: 'Utensils' },
    { name: 'Driver / Watchman', iconName: 'Car' },
  ],
  Transportation: [
    { name: 'Auto / Rickshaw', iconName: 'Bus' },
    { name: 'Cab / Taxi', iconName: 'Car' },
    { name: 'Bus / Train', iconName: 'Bus' },
    { name: 'Parking / Toll', iconName: 'Receipt' },
  ],
  Fuel: [
    { name: 'Petrol', iconName: 'Fuel' },
    { name: 'Diesel', iconName: 'Fuel' },
    { name: 'CNG', iconName: 'Flame' },
    { name: 'EV Charging', iconName: 'Zap' },
  ],
  'Vehicle Service & Repair': [
    { name: 'Bike Service', iconName: 'Wrench' },
    { name: 'Car Service', iconName: 'Car' },
    { name: 'Tyre / Puncture', iconName: 'Wrench' },
    { name: 'Car / Bike Wash', iconName: 'Droplets' },
  ],
  Hospital: [
    { name: 'Admission / Ward', iconName: 'Hospital' },
    { name: 'Emergency Visit', iconName: 'Hospital' },
    { name: 'Surgery / Treatment', iconName: 'Stethoscope' },
  ],
  Medicine: [
    { name: 'Tablets / Syrup', iconName: 'Pill' },
    { name: 'Monthly Medicines', iconName: 'Pill' },
    { name: 'First Aid / Care', iconName: 'Heart' },
  ],
  'Doctor & Tests': [
    { name: 'Doctor Consultation', iconName: 'Stethoscope' },
    { name: 'Blood / Lab Tests', iconName: 'Hospital' },
    { name: 'Dental / Eye Check', iconName: 'Stethoscope' },
  ],
  'School Fees': [
    { name: 'Term / Tuition Fees', iconName: 'GraduationCap' },
    { name: 'Books & Stationery', iconName: 'BookOpen' },
    { name: 'Uniform & Shoes', iconName: 'Shirt' },
    { name: 'School Bus / Van', iconName: 'Bus' },
  ],
  Tuition: [
    { name: 'Monthly Class Fee', iconName: 'BookOpen' },
    { name: 'Exam / Notes', iconName: 'GraduationCap' },
    { name: 'Online Course', iconName: 'Laptop' },
  ],
  Clothing: [
    { name: 'Daily Wear', iconName: 'Shirt' },
    { name: 'Festival / Function', iconName: 'Sparkles' },
    { name: 'Footwear', iconName: 'ShoppingBag' },
    { name: 'Tailoring', iconName: 'Scissors' },
  ],
  Shopping: [
    { name: 'Online Order', iconName: 'ShoppingBag' },
    { name: 'Electronics', iconName: 'Smartphone' },
    { name: 'Home Decor', iconName: 'Home' },
    { name: 'Accessories', iconName: 'Tag' },
  ],
  Entertainment: [
    { name: 'Movie / Cinema', iconName: 'Film' },
    { name: 'OTT Subscription', iconName: 'Music' },
    { name: 'Outing / Games', iconName: 'PartyPopper' },
  ],
  'Vyavhar (Weddings & Functions)': [
    { name: 'Chandlo / Shagun', iconName: 'Sparkles' },
    { name: 'Gift Envelope', iconName: 'Gift' },
    { name: 'Function Expense', iconName: 'PartyPopper' },
  ],
  Gifts: [
    { name: 'Birthday Gift', iconName: 'Gift' },
    { name: 'Anniversary Gift', iconName: 'Heart' },
    { name: 'Festival Gift', iconName: 'PartyPopper' },
  ],
  'Puja & Donations': [
    { name: 'Mandir / Seva', iconName: 'HeartHandshake' },
    { name: 'Prasad / Flowers', iconName: 'Sparkles' },
    { name: 'Puja Items', iconName: 'Flame' },
    { name: 'Charity / Daan', iconName: 'HandHelping' },
  ],
  Travel: [
    { name: 'Train / Flight Tickets', iconName: 'Plane' },
    { name: 'Hotel Stay', iconName: 'Building' },
    { name: 'Trip Food & Sightseeing', iconName: 'Bus' },
  ],
  Kids: [
    { name: 'Toys & Games', iconName: 'Baby' },
    { name: 'Pocket Money', iconName: 'Coins' },
    { name: 'Sports / Hobby', iconName: 'Dumbbell' },
  ],
  'Beauty & Personal Care': [
    { name: 'Haircut / Salon', iconName: 'Scissors' },
    { name: 'Skincare / Cosmetics', iconName: 'Sparkles' },
    { name: 'Personal Hygiene', iconName: 'Droplets' },
  ],
  Insurance: [
    { name: 'Health Insurance', iconName: 'ShieldCheck' },
    { name: 'Life / Term Insurance', iconName: 'Shield' },
  ],
  Salary: [
    { name: 'Monthly Salary', iconName: 'Briefcase' },
    { name: 'Bonus / Incentive', iconName: 'Award' },
    { name: 'Arrears', iconName: 'Banknote' },
  ],
  Business: [
    { name: 'Daily Sales', iconName: 'Store' },
    { name: 'Client Payment', iconName: 'Wallet' },
    { name: 'Commission', iconName: 'TrendingUp' },
  ],
  Freelance: [
    { name: 'Project Payment', iconName: 'Laptop' },
    { name: 'Consulting Fee', iconName: 'Briefcase' },
  ],
  'Rental Income': [
    { name: 'House / Flat Rent', iconName: 'Home' },
    { name: 'Shop / Office Rent', iconName: 'Building2' },
  ],
};

function guessIconForSubName(name: string, fallbackIconName: string): string {
  const s = name.toLowerCase();
  if (/milk|water|wash|plumb|curd|paneer/.test(s)) return 'Droplets';
  if (/tea|coffee|snack|cafe/.test(s)) return 'Coffee';
  if (/hotel|lunch|dinner|cook|food|tiffin|kitchen|utensil/.test(s)) return 'Utensils';
  if (/veg|fruit|carrot/.test(s)) return 'Carrot';
  if (/d-?mart|kirana|grocery|supermarket/.test(s)) return 'ShoppingBasket';
  if (/online|order|shop|shoe|foot/.test(s)) return 'ShoppingBag';
  if (/petrol|diesel|fuel/.test(s)) return 'Fuel';
  if (/cng|gas|puja|diya|oil|spice/.test(s)) return 'Flame';
  if (/car|cab|taxi|driver|emi/.test(s)) return 'Car';
  if (/bus|auto|rickshaw|train|van/.test(s)) return 'Bus';
  if (/flight|plane|ticket/.test(s)) return 'Plane';
  if (/bike|service|repair|tyre|puncture|paint|carpenter/.test(s)) return 'Wrench';
  if (/electric|ev|charging/.test(s)) return 'Zap';
  if (/mobile|recharge|phone|electronic/.test(s)) return 'Smartphone';
  if (/wi-?fi|internet|broadband/.test(s)) return 'Wifi';
  if (/doctor|dental|eye|check|consult/.test(s)) return 'Stethoscope';
  if (/hospital|lab|blood|test|emergency|surgery/.test(s)) return 'Hospital';
  if (/tablet|syrup|med/.test(s)) return 'Pill';
  if (/school|tuition|exam|fee|course/.test(s)) return 'GraduationCap';
  if (/book|note|stationery/.test(s)) return 'BookOpen';
  if (/cloth|wear|uniform|shirt/.test(s)) return 'Shirt';
  if (/salon|hair|tailor|cut/.test(s)) return 'Scissors';
  if (/gift|envelope/.test(s)) return 'Gift';
  if (/mandir|seva|charity|daan|donat/.test(s)) return 'HeartHandshake';
  if (/movie|cinema|dth|tv/.test(s)) return 'Film';
  if (/ott|music/.test(s)) return 'Music';
  if (/festival|party|birthday|outing/.test(s)) return 'PartyPopper';
  if (/rent|house|home|flat/.test(s)) return 'Home';
  if (/salary|office|project|consult/.test(s)) return 'Briefcase';
  if (/bonus|award/.test(s)) return 'Award';
  if (/shop|store|sales/.test(s)) return 'Store';
  if (/insurance|health/.test(s)) return 'ShieldCheck';
  if (/baby|toy|kid/.test(s)) return 'Baby';
  if (/gym|sport|hobby/.test(s)) return 'Dumbbell';
  return fallbackIconName;
}

/**
 * Returns the effective subcategory options for a category.
 * If the user explicitly saved `category.subCategories` (even empty array), respect that list.
 * Otherwise return the thoughtful built-in family defaults for that category name.
 */
export function getSubCategoriesForCategory(
  category: Category | undefined,
  fallbackIconName = 'Tag'
): SubCategoryOption[] {
  if (!category) return [];
  const defaults = DEFAULT_SUB_CATEGORIES[category.name] || [];

  if (Array.isArray(category.subCategories)) {
    return category.subCategories
      .map((s) => s.trim())
      .filter(Boolean)
      .map((name) => {
        const match = defaults.find((d) => d.name.toLowerCase() === name.toLowerCase());
        return {
          name,
          iconName: match ? match.iconName : guessIconForSubName(name, category.icon || fallbackIconName),
        };
      });
  }

  return defaults;
}

export function resolveSubCategoryIcon(
  subName: string,
  category: Category | undefined,
  fallbackIconName = 'Tag'
): LucideIcon {
  const options = getSubCategoriesForCategory(category, fallbackIconName);
  const found = options.find((o) => o.name.toLowerCase() === subName.toLowerCase());
  const iconName = found ? found.iconName : guessIconForSubName(subName, category?.icon || fallbackIconName);
  return getIconComponent(iconName, fallbackIconName);
}

export function getDefaultSubCategoryNames(categoryName: string): string[] {
  return (DEFAULT_SUB_CATEGORIES[categoryName] || []).map((o) => o.name);
}
