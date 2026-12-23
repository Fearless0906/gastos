import { SymbolView } from 'expo-symbols';
import { Text } from 'react-native';

type IconName =
  | 'home'
  | 'history'
  | 'plus'
  | 'budget'
  | 'reports'
  | 'bell'
  | 'settings'
  | 'back'
  | 'search'
  | 'edit'
  | 'trash'
  | 'calendar'
  | 'chevron'
  | 'check'
  | 'warning'
  | 'food'
  | 'groceries'
  | 'transport'
  | 'bills'
  | 'wifi'
  | 'rent'
  | 'health'
  | 'family'
  | 'shopping'
  | 'savings'
  | 'other'
  | 'bank'
  | 'download'
  | 'fingerprint'
  | 'pin'
  | 'moon'
  | 'logout'
  | 'copy'
  | 'note'
  | 'clock';

const ICONS = {
  home: { ios: 'house.fill', android: 'home', web: 'home' },
  history: { ios: 'list.bullet.rectangle', android: 'receipt_long', web: 'receipt_long' },
  plus: { ios: 'plus', android: 'add', web: 'add' },
  budget: { ios: 'chart.pie.fill', android: 'pie_chart', web: 'pie_chart' },
  reports: { ios: 'chart.bar.fill', android: 'bar_chart', web: 'bar_chart' },
  bell: { ios: 'bell', android: 'notifications', web: 'notifications' },
  settings: { ios: 'gearshape', android: 'settings', web: 'settings' },
  back: { ios: 'chevron.left', android: 'arrow_back', web: 'arrow_back' },
  search: { ios: 'magnifyingglass', android: 'search', web: 'search' },
  edit: { ios: 'pencil', android: 'edit', web: 'edit' },
  trash: { ios: 'trash', android: 'delete', web: 'delete' },
  calendar: { ios: 'calendar', android: 'calendar_today', web: 'calendar_today' },
  chevron: { ios: 'chevron.right', android: 'chevron_right', web: 'chevron_right' },
  check: { ios: 'checkmark.circle.fill', android: 'check_circle', web: 'check_circle' },
  warning: { ios: 'exclamationmark.triangle.fill', android: 'warning', web: 'warning' },
  food: { ios: 'fork.knife', android: 'restaurant', web: 'restaurant' },
  groceries: { ios: 'basket', android: 'shopping_basket', web: 'shopping_basket' },
  transport: { ios: 'car.fill', android: 'directions_car', web: 'directions_car' },
  bills: { ios: 'bolt.fill', android: 'bolt', web: 'bolt' },
  wifi: { ios: 'wifi', android: 'wifi', web: 'wifi' },
  rent: { ios: 'house', android: 'home', web: 'home' },
  health: { ios: 'cross.case', android: 'medical_services', web: 'medical_services' },
  family: { ios: 'person.2', android: 'group', web: 'group' },
  shopping: { ios: 'bag', android: 'shopping_bag', web: 'shopping_bag' },
  savings: { ios: 'wallet.pass', android: 'account_balance_wallet', web: 'account_balance_wallet' },
  other: { ios: 'ellipsis', android: 'more_horiz', web: 'more_horiz' },
  bank: { ios: 'building.columns', android: 'account_balance', web: 'account_balance' },
  download: { ios: 'square.and.arrow.down', android: 'download', web: 'download' },
  fingerprint: { ios: 'touchid', android: 'fingerprint', web: 'fingerprint' },
  pin: { ios: 'lock.rectangle', android: 'pin', web: 'pin' },
  moon: { ios: 'moon', android: 'dark_mode', web: 'dark_mode' },
  logout: { ios: 'rectangle.portrait.and.arrow.right', android: 'logout', web: 'logout' },
  copy: { ios: 'doc.on.doc', android: 'content_copy', web: 'content_copy' },
  note: { ios: 'line.3.horizontal', android: 'notes', web: 'notes' },
  clock: { ios: 'clock', android: 'schedule', web: 'schedule' },
} as const;

const FALLBACK: Record<IconName, string> = {
  home: '⌂',
  history: '☰',
  plus: '+',
  budget: '◔',
  reports: '▥',
  bell: '🔔',
  settings: '⚙',
  back: '‹',
  search: '⌕',
  edit: '✎',
  trash: '🗑',
  calendar: '📅',
  chevron: '›',
  check: '✓',
  warning: '▲',
  food: '🍽',
  groceries: '🧺',
  transport: '🚗',
  bills: '⚡',
  wifi: '📶',
  rent: '⌂',
  health: '✚',
  family: '👪',
  shopping: '🛍',
  savings: '👛',
  other: '···',
  bank: '🏦',
  download: '↓',
  fingerprint: '◉',
  pin: '▣',
  moon: '☾',
  logout: '↪',
  copy: '⧉',
  note: '≡',
  clock: '◷',
};

export function iconForCategory(name: string, icon?: string): IconName {
  const key = `${name} ${icon ?? ''}`.toLowerCase();
  if (key.includes('food') || key.includes('restaurant')) return 'food';
  if (key.includes('grocer') || key.includes('cart')) return 'groceries';
  if (key.includes('transport') || key.includes('bus')) return 'transport';
  if (key.includes('bill') || key.includes('receipt')) return 'bills';
  if (key.includes('load') || key.includes('internet') || key.includes('phone')) return 'wifi';
  if (key.includes('rent') || key.includes('home')) return 'rent';
  if (key.includes('health') || key.includes('med')) return 'health';
  if (key.includes('family') || key.includes('people')) return 'family';
  if (key.includes('shop') || key.includes('bag')) return 'shopping';
  if (key.includes('saving') || key.includes('wallet')) return 'savings';
  return 'other';
}

export function categoryTint(name: string): { bg: string; fg: string } {
  const key = name.toLowerCase();
  if (key.includes('food')) return { bg: '#F6E7B8', fg: '#8A6A1F' };
  if (key.includes('grocer')) return { bg: '#D6E6F5', fg: '#2B5F8A' };
  if (key.includes('transport')) return { bg: '#D6E6F5', fg: '#2B5F8A' };
  if (key.includes('load') || key.includes('internet')) return { bg: '#F6E7B8', fg: '#8A6A1F' };
  if (key.includes('rent')) return { bg: '#F8D4D0', fg: '#A33B32' };
  if (key.includes('bill')) return { bg: '#E8DFF5', fg: '#6B4C9A' };
  if (key.includes('health')) return { bg: '#F8D4D0', fg: '#A33B32' };
  if (key.includes('family')) return { bg: '#D8EEDD', fg: '#2F7D4A' };
  if (key.includes('shop')) return { bg: '#F6E7B8', fg: '#8A6A1F' };
  if (key.includes('saving')) return { bg: '#D8EEDD', fg: '#2F7D4A' };
  return { bg: '#EEEAE2', fg: '#5C564C' };
}

export function Icon({
  name,
  color,
  size = 20,
}: {
  name: IconName;
  color: string;
  size?: number;
}) {
  return (
    <SymbolView
      name={ICONS[name]}
      tintColor={color}
      size={size}
      fallback={
        <Text style={{ color, fontSize: size * 0.8, lineHeight: size }}>{FALLBACK[name]}</Text>
      }
    />
  );
}
