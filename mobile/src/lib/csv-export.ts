import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Platform } from 'react-native';

import { buildTransactionsCsv, csvFileName } from '@/lib/csv';
import type { Account, Category, Transaction } from '@/lib/types';

const UTF8_BOM = '\uFEFF';

export async function exportTransactionsCsv(input: {
  transactions: Transaction[];
  accounts: Account[];
  categories: Category[];
  month: string;
}): Promise<void> {
  const csv = `${UTF8_BOM}${buildTransactionsCsv(
    input.transactions,
    input.accounts,
    input.categories,
    input.month,
  )}`;
  const filename = csvFileName(input.month);

  if (Platform.OS === 'web') {
    if (typeof document === 'undefined') {
      throw new Error('CSV export needs a browser download.');
    }
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
    return;
  }

  const file = new File(Paths.cache, filename);
  file.create({ overwrite: true });
  await file.write(csv);
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Export transactions',
    UTI: 'public.comma-separated-values-text',
  });
}
