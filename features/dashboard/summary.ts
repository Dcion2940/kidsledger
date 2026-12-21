import { TransactionType, type Investment, type Price, type Transaction } from '../../types';
import {
  DEFAULT_US_BROKER,
  DEFAULT_US_ORDER_CHANNEL,
  calculateNetAmountTwd,
  calculateTradeTotal,
  getInvestmentLookupKey,
  getPriceFxRateToTwd
} from '../../utils/investments';

interface SellAllocationEntry {
  lotId: string;
  quantity: number;
}

interface DashboardLotState {
  lotId: string;
  symbol: string;
  market: 'TW' | 'US';
  buyDate: string;
  remainingQuantity: number;
  remainingCost: number;
  remainingCostTwd: number;
  unitCost: number;
  unitCostTwd: number;
}

const parseSellAllocations = (raw?: string): SellAllocationEntry[] => {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((item) => ({
        lotId: String(item?.lotId || ''),
        quantity: Number(item?.quantity || 0)
      }))
      .filter((item) => item.lotId && item.quantity > 0);
  } catch {
    return [];
  }
};

interface DashboardSummaryInput {
  selectedChildId: string;
  transactions: readonly Transaction[];
  investments: readonly Investment[];
  prices: readonly Price[];
  usdTwdReferenceRate: number | undefined;
}

export function buildDashboardSummary({
  selectedChildId,
  transactions,
  investments,
  prices,
  usdTwdReferenceRate
}: DashboardSummaryInput) {
  const childTransactions = transactions.filter(t => t.childId === selectedChildId);
  const childInvestments = investments.filter(i => i.childId === selectedChildId);
  const priceBySymbol = new Map<string, Price>(
    prices.map((item) => [getInvestmentLookupKey(item.market || 'TW', item.symbol), item])
  );

  const portfolioSummary = (() => {
    const openLotsBySymbol = new Map<string, DashboardLotState[]>();
    const sortedInvestments = [...childInvestments].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    sortedInvestments.forEach((investment) => {
      const symbol = investment.symbol.toUpperCase();
      const lookupKey = getInvestmentLookupKey(investment.market || 'TW', symbol);
      const lots = openLotsBySymbol.get(lookupKey) || [];

      if (investment.action === 'BUY') {
        lots.push({
          lotId: investment.id,
          symbol,
          market: investment.market || 'TW',
          buyDate: investment.date,
          remainingQuantity: investment.quantity,
          remainingCost: investment.totalAmount,
          remainingCostTwd: Number(investment.netAmountTwd || 0),
          unitCost: investment.quantity > 0 ? investment.totalAmount / investment.quantity : 0,
          unitCostTwd: investment.quantity > 0 ? Number(investment.netAmountTwd || 0) / investment.quantity : 0
        });
        openLotsBySymbol.set(lookupKey, lots);
        return;
      }

      let remainingToSell = investment.quantity;
      const specifiedAllocations = parseSellAllocations(investment.sellAllocations);
      let candidateLots: DashboardLotState[] = [];

      if (investment.sellStrategy === 'SPECIFIC' && specifiedAllocations.length > 0) {
        candidateLots = specifiedAllocations
          .map((allocation) => lots.find((lot) => lot.lotId === allocation.lotId))
          .filter((lot): lot is DashboardLotState => Boolean(lot));
      } else if (investment.sellStrategy === 'LOWEST_COST') {
        candidateLots = [...lots].sort((a, b) => a.unitCost - b.unitCost || a.buyDate.localeCompare(b.buyDate) || a.lotId.localeCompare(b.lotId));
      } else {
        candidateLots = [...lots].sort((a, b) => a.buyDate.localeCompare(b.buyDate) || a.lotId.localeCompare(b.lotId));
      }

      const explicitAllocationMap = new Map(specifiedAllocations.map((allocation) => [allocation.lotId, allocation.quantity]));

      for (const lot of candidateLots) {
        if (remainingToSell <= 0) break;
        if (lot.remainingQuantity <= 0) continue;

        const allowedQuantity = explicitAllocationMap.size > 0
          ? Math.min(explicitAllocationMap.get(lot.lotId) || 0, lot.remainingQuantity, remainingToSell)
          : Math.min(lot.remainingQuantity, remainingToSell);

        if (allowedQuantity <= 0) continue;

        const costPortion = lot.unitCost * allowedQuantity;
        const costPortionTwd = lot.unitCostTwd * allowedQuantity;
        lot.remainingQuantity -= allowedQuantity;
        lot.remainingCost = Math.max(0, lot.remainingCost - costPortion);
        lot.remainingCostTwd = Math.max(0, lot.remainingCostTwd - costPortionTwd);
        if (lot.remainingQuantity <= 0) {
          lot.remainingQuantity = 0;
          lot.remainingCost = 0;
          lot.remainingCostTwd = 0;
        }
        remainingToSell -= allowedQuantity;
      }

      openLotsBySymbol.set(lookupKey, lots.filter((lot) => lot.remainingQuantity > 0));
    });

    let marketValue = 0;
    let costBasis = 0;
    let estimatedSellValue = 0;

    Array.from(openLotsBySymbol.entries()).forEach(([lookupKey, lots]) => {
      const activeLots = lots.filter((lot) => lot.remainingQuantity > 0);
      if (activeLots.length === 0) return;

      const market = activeLots[0]?.market || 'TW';
      const shares = activeLots.reduce((sum, lot) => sum + lot.remainingQuantity, 0);
      const remainingCostTwd = activeLots.reduce((sum, lot) => sum + lot.remainingCostTwd, 0);
      const priceRow = priceBySymbol.get(lookupKey);
      const marketPrice = Number(priceRow?.price || 0);
      const currentFxRateToTwd = market === 'US' ? getPriceFxRateToTwd(priceRow, usdTwdReferenceRate || 0) : 1;

      marketValue += market === 'US' ? shares * marketPrice * currentFxRateToTwd : shares * marketPrice;
      costBasis += remainingCostTwd;
      estimatedSellValue += marketPrice > 0
        ? calculateNetAmountTwd({
            market,
            totalAmount: calculateTradeTotal({
              market,
              quantity: shares,
              price: marketPrice,
              action: 'SELL',
              broker: market === 'US' ? DEFAULT_US_BROKER : '',
              orderChannel: market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
            }),
            fxRateToTwd: currentFxRateToTwd
          })
        : 0;
    });

    return {
      marketValue,
      costBasis,
      unrealizedPnl: estimatedSellValue - costBasis
    };
  })();

  const investedInMarket = Math.max(Math.round(portfolioSummary.marketValue), 0);

  const stats = {
    income: childTransactions.filter(t => t.type === TransactionType.INCOME).reduce((s, t) => s + t.amount, 0),
    expense: childTransactions.filter(t => t.type === TransactionType.EXPENSE).reduce((s, t) => s + t.amount, 0),
    investment:
      childTransactions.filter(t => t.type === TransactionType.INVESTMENT).reduce((s, t) => s + t.amount, 0) +
      childInvestments.reduce((s, i) => i.action === 'BUY' ? s + (i.netAmountTwd || 0) : s - (i.netAmountTwd || 0), 0),
  };
  const balance = stats.income - stats.expense - stats.investment;
  const assetDistributionData = [
    { name: '可用餘額', value: Math.max(Math.round(balance), 0), color: '#10b981' },
    { name: '股市中資金', value: Math.max(Math.round(investedInMarket), 0), color: '#f59e0b' }
  ];
  const assetDistributionTotal = assetDistributionData.reduce((sum, item) => sum + item.value, 0);

  return {
    transactions: childTransactions,
    income: stats.income,
    expense: stats.expense,
    balance,
    investedInMarket,
    assetDistributionData,
    assetDistributionTotal
  };
}

export type DashboardSummary = ReturnType<typeof buildDashboardSummary>;
