import type { AccountType } from '@/lib/types';

export const ACCOUNT_TYPE_LABELS: Record<AccountType, string> = {
  cash: 'Cash',
  bank: 'Bank',
  'e-wallet': 'E-wallet',
  credit_card: 'Credit card',
};
