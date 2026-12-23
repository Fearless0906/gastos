import type { Account, AccountBalance, Transaction } from '@/lib/types';

function active(transactions: Transaction[]): Transaction[] {
  return transactions.filter((row) => row.deleted_at === null);
}

export function calculateAccountBalance(
  account: Account,
  transactions: Transaction[],
): AccountBalance {
  let incomeIn = 0;
  let expensesOut = 0;
  let transfersIn = 0;
  let transfersOut = 0;

  for (const row of active(transactions)) {
    if (row.type === 'income' && row.account === account.id) {
      incomeIn += row.amount;
    } else if (row.type === 'expense' && row.account === account.id) {
      expensesOut += row.amount;
    } else if (row.type === 'transfer') {
      if (row.destination_account === account.id) {
        transfersIn += row.amount;
      }
      if (row.account === account.id) {
        transfersOut += row.amount;
      }
    }
  }

  if (account.type === 'credit_card') {
    const amountOwed =
      account.opening_balance + expensesOut + transfersOut - transfersIn - incomeIn;
    return {
      accountId: account.id,
      kind: account.type,
      openingBalance: account.opening_balance,
      amount: amountOwed,
      creditLimit: account.credit_limit,
      availableCredit:
        account.credit_limit === null ? null : account.credit_limit - amountOwed,
    };
  }

  return {
    accountId: account.id,
    kind: account.type,
    openingBalance: account.opening_balance,
    amount: account.opening_balance + incomeIn + transfersIn - expensesOut - transfersOut,
    creditLimit: null,
    availableCredit: null,
  };
}

export function countsAsSpending(transaction: Transaction): boolean {
  return transaction.deleted_at === null && transaction.type === 'expense';
}

export function countsAsIncome(transaction: Transaction): boolean {
  return transaction.deleted_at === null && transaction.type === 'income';
}
