import { useState } from 'react';
import { getFinancialAdvice } from '../../services/openaiService';
import type { Transaction } from '../../types';

export function useDashboardInteractions() {
  const [advice, setAdvice] = useState<string | null>(null);
  const [loadingAdvice, setLoadingAdvice] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);

  const requestAdvice = async (childName: string, transactions: Transaction[]) => {
    setLoadingAdvice(true);
    setAdvice(await getFinancialAdvice(childName, transactions));
    setLoadingAdvice(false);
  };

  const saveEditing = async (onUpdate: (transaction: Transaction) => Promise<void>) => {
    const draft = editingTransaction;
    if (!draft) return;
    await onUpdate(draft);
    setEditingTransaction(null);
  };

  return {
    advice, loadingAdvice, requestAdvice, editingTransaction, setEditingTransaction, saveEditing
  };
}
