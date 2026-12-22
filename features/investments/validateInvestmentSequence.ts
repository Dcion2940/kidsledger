import type { Investment } from '../../types';

export const validateInvestmentSequence = (allInvestments: Investment[], childId: string): string | null => {
  const holdings = new Map<string, number>();
  const childRows = allInvestments
    .filter((item) => item.childId === childId)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

  for (const item of childRows) {
    if (!Number.isFinite(item.quantity) || item.quantity <= 0) {
      return `股票 ${item.symbol} 的股數必須大於 0`;
    }

    const symbol = item.symbol.toUpperCase();
    const current = holdings.get(symbol) || 0;
    if (item.action === 'BUY') {
      holdings.set(symbol, current + item.quantity);
      continue;
    }

    if (current < item.quantity) {
      return `股票 ${symbol} 在 ${item.date} 嘗試賣出 ${item.quantity} 股，但可用持股僅 ${current} 股`;
    }
    holdings.set(symbol, current - item.quantity);
  }

  return null;
};
