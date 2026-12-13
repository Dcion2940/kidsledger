import type { Investment, InvestmentMarket, Price, SupportedCurrency } from '../../types';
import {DEFAULT_US_BROKER, DEFAULT_US_ORDER_CHANNEL, calculateNetAmountTwd, calculateTradeTotal, getMarketTradeCurrency, getPriceFxRateToTwd} from '../../utils/investments';
export interface HoldingSummary {
  key: string;
  market: InvestmentMarket;
  symbol: string;
  companyName: string;
  tradeCurrency: SupportedCurrency;
  shares: number;
  avgCostTrade: number;
  costBasisTrade: number;
  costBasisTwd: number;
  marketPriceTrade: number;
  marketValueTrade: number;
  marketValueTwd: number;
  unrealizedPnlTrade: number;
  unrealizedPnlTwd: number;
  unrealizedReturnPct: number;
  realizedPnlTrade: number;
  realizedPnlTwd: number;
  currentFxRateToTwd: number;
}

interface LotState {
  lotId: string;
  key: string;
  market: InvestmentMarket;
  symbol: string;
  companyName: string;
  tradeCurrency: SupportedCurrency;
  fxRateToTwd: number;
  buyDate: string;
  buyPriceTrade: number;
  remainingQuantity: number;
  remainingCostTrade: number;
  remainingCostTwd: number;
  unitCostTrade: number;
  unitCostTwd: number;
}

export interface LotDetail extends LotState {
  marketPriceTrade: number;
  marketValueTrade: number;
  marketValueTwd: number;
  unrealizedPnlTrade: number;
  unrealizedPnlTwd: number;
  unrealizedReturnPct: number;
  currentFxRateToTwd: number;
}

interface SellAllocationEntry {
  lotId: string;
  quantity: number;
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

const getHoldingKey = (market: InvestmentMarket, symbol: string) => `${market}:${symbol.trim().toUpperCase()}`;

export function calculatePortfolio(childInvestments: Investment[], priceByKey: Map<string,Price>, usdTwdReferenceRate: number) {
    const issues: {tradeId:string;reason:string}[]=[];
    const realizedEvents: {tradeId:string;date:string;quantity:number;costBasisTrade:number;costBasisTwd:number;realizedPnlTrade:number;realizedPnlTwd:number;matchedLots:{lotId:string;quantity:number;costTrade:number;costTwd:number}[]}[]=[];
    const openLotsByKey = new Map<string, LotState[]>();
    const realizedByKey = new Map<string, { trade: number; twd: number; currency: SupportedCurrency }>();
    const sorted = [...childInvestments].sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));

    sorted.forEach((inv) => {
      if(!Number.isFinite(inv.quantity)||inv.quantity<=0||!Number.isFinite(inv.totalAmount)||!['BUY','SELL'].includes(inv.action))issues.push({tradeId:inv.id,reason:'成交數量或金額格式異常'});
      const market = inv.market || 'TW';
      const key = getHoldingKey(market, inv.symbol);
      const currency = inv.tradeCurrency || getMarketTradeCurrency(market);
      const lots = openLotsByKey.get(key) || [];

      if (inv.action === 'BUY') {
        lots.push({
          lotId: inv.id,
          key,
          market,
          symbol: inv.symbol.toUpperCase(),
          companyName: inv.companyName?.trim() || inv.symbol.toUpperCase(),
          tradeCurrency: currency,
          fxRateToTwd: Number(inv.fxRateToTwd || (market === 'US' ? 0 : 1)),
          buyDate: inv.date,
          buyPriceTrade: Number(inv.price || 0),
          remainingQuantity: inv.quantity,
          remainingCostTrade: inv.totalAmount,
          remainingCostTwd: Number(inv.netAmountTwd || 0),
          unitCostTrade: inv.quantity > 0 ? inv.totalAmount / inv.quantity : 0,
          unitCostTwd: inv.quantity > 0 ? Number(inv.netAmountTwd || 0) / inv.quantity : 0
        });
        openLotsByKey.set(key, lots);
        return;
      }

      let remainingToSell = inv.quantity;
      let soldCostTrade = 0;
      let soldCostTwd = 0;
      const specifiedAllocations = parseSellAllocations(inv.sellAllocations);
      const matchedLots:{lotId:string;quantity:number;costTrade:number;costTwd:number}[]=[];
      if(inv.sellStrategy==='SPECIFIC'){
        if(!specifiedAllocations.length||new Set(specifiedAllocations.map(a=>a.lotId)).size!==specifiedAllocations.length||Math.abs(specifiedAllocations.reduce((n,a)=>n+a.quantity,0)-inv.quantity)>0.000001||specifiedAllocations.some(a=>!Number.isFinite(a.quantity)||a.quantity>(lots.find(l=>l.lotId===a.lotId)?.remainingQuantity||0)))issues.push({tradeId:inv.id,reason:'指定批次不存在、股數不足或加總不符'});
      }else if(specifiedAllocations.length)issues.push({tradeId:inv.id,reason:'非指定批次策略卻帶入批次分配'});
      let candidateLots: LotState[] = [];

      if (inv.sellStrategy === 'SPECIFIC' && specifiedAllocations.length > 0) {
        candidateLots = specifiedAllocations
          .map((allocation) => lots.find((lot) => lot.lotId === allocation.lotId))
          .filter((lot): lot is LotState => Boolean(lot));
      } else if (inv.sellStrategy === 'LOWEST_COST') {
        candidateLots = [...lots].sort((a, b) => a.unitCostTrade - b.unitCostTrade || a.buyDate.localeCompare(b.buyDate) || a.lotId.localeCompare(b.lotId));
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

        const costTradePortion = lot.unitCostTrade * allowedQuantity;
        const costTwdPortion = lot.unitCostTwd * allowedQuantity;
        lot.remainingQuantity -= allowedQuantity;
        lot.remainingCostTrade = Math.max(0, lot.remainingCostTrade - costTradePortion);
        lot.remainingCostTwd = Math.max(0, lot.remainingCostTwd - costTwdPortion);
        if (lot.remainingQuantity <= 0) {
          lot.remainingQuantity = 0;
          lot.remainingCostTrade = 0;
          lot.remainingCostTwd = 0;
        }
        remainingToSell -= allowedQuantity;
        soldCostTrade += costTradePortion;
        soldCostTwd += costTwdPortion;
        matchedLots.push({lotId:lot.lotId,quantity:allowedQuantity,costTrade:costTradePortion,costTwd:costTwdPortion});
      }

      if(remainingToSell>0.000001)issues.push({tradeId:inv.id,reason:'成交當時可用股數不足，或批次分配無法完整扣除'});
      realizedEvents.push({tradeId:inv.id,date:inv.date,quantity:inv.quantity,costBasisTrade:soldCostTrade,costBasisTwd:soldCostTwd,realizedPnlTrade:inv.totalAmount-soldCostTrade,realizedPnlTwd:Number(inv.netAmountTwd||0)-soldCostTwd,matchedLots});

      const current = realizedByKey.get(key) || { trade: 0, twd: 0, currency };
      current.trade += inv.totalAmount - soldCostTrade;
      current.twd += Number(inv.netAmountTwd || 0) - soldCostTwd;
      realizedByKey.set(key, current);
      openLotsByKey.set(key, lots.filter((lot) => lot.remainingQuantity > 0));
    });

    const lotDetailsMap = new Map<string, LotDetail[]>();
    const holdingRows: HoldingSummary[] = [];

    Array.from(new Set([...openLotsByKey.keys(), ...realizedByKey.keys()])).forEach((key) => {
      const lots = (openLotsByKey.get(key) || []).filter((lot) => lot.remainingQuantity > 0);
      const priceRow = priceByKey.get(key);
      const market = lots[0]?.market || (priceRow?.market || 'TW');
      const currency = lots[0]?.tradeCurrency || (priceRow?.currency || getMarketTradeCurrency(market));
      const marketPriceTrade = Number(priceRow?.price || 0);
      const fallbackFxRate = lots.find((lot) => lot.fxRateToTwd > 0)?.fxRateToTwd || 0;
      const currentFxRateToTwd = market === 'US' ? getPriceFxRateToTwd(priceRow, usdTwdReferenceRate || fallbackFxRate) : 1;

      const detailedLots = lots
        .map((lot) => {
          const marketValueTrade = lot.remainingQuantity * marketPriceTrade;
          const estimatedSellTrade = marketPriceTrade > 0
            ? calculateTradeTotal({
                market,
                quantity: lot.remainingQuantity,
                price: marketPriceTrade,
                action: 'SELL',
                broker: market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
              })
            : lot.remainingCostTrade;
          const marketValueTwd = market === 'US' ? marketValueTrade * currentFxRateToTwd : marketValueTrade;
          const estimatedSellTwd = marketPriceTrade > 0
            ? calculateNetAmountTwd({
                market,
                totalAmount: estimatedSellTrade,
                fxRateToTwd: currentFxRateToTwd
              })
            : lot.remainingCostTwd;
          const unrealizedPnlTrade = marketPriceTrade > 0 ? estimatedSellTrade - lot.remainingCostTrade : 0;
          const unrealizedPnlTwd = marketPriceTrade > 0 ? estimatedSellTwd - lot.remainingCostTwd : 0;
          const unrealizedReturnPct = lot.remainingCostTwd > 0 ? (unrealizedPnlTwd / lot.remainingCostTwd) * 100 : 0;

          return {
            ...lot,
            marketPriceTrade,
            marketValueTrade,
            marketValueTwd,
            unrealizedPnlTrade,
            unrealizedPnlTwd,
            unrealizedReturnPct,
            currentFxRateToTwd
          };
        })
        .sort((a, b) => a.buyDate.localeCompare(b.buyDate) || a.lotId.localeCompare(b.lotId));

      if (detailedLots.length > 0) {
        lotDetailsMap.set(key, detailedLots);
      }

      const shares = detailedLots.reduce((sum, lot) => sum + lot.remainingQuantity, 0);
      const costBasisTrade = detailedLots.reduce((sum, lot) => sum + lot.remainingCostTrade, 0);
      const costBasisTwd = detailedLots.reduce((sum, lot) => sum + lot.remainingCostTwd, 0);
      const marketValueTrade = detailedLots.reduce((sum, lot) => sum + lot.marketValueTrade, 0);
      const marketValueTwd = detailedLots.reduce((sum, lot) => sum + lot.marketValueTwd, 0);
      const estimatedSellTrade = marketPriceTrade > 0
        ? calculateTradeTotal({
            market,
            quantity: shares,
            price: marketPriceTrade,
            action: 'SELL',
            broker: market === 'US' ? DEFAULT_US_BROKER : '',
            orderChannel: market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
          })
        : costBasisTrade;
      const estimatedSellTwd = marketPriceTrade > 0
        ? calculateNetAmountTwd({
            market,
            totalAmount: estimatedSellTrade,
            fxRateToTwd: currentFxRateToTwd
          })
        : costBasisTwd;
      const unrealizedPnlTrade = marketPriceTrade > 0 ? estimatedSellTrade - costBasisTrade : 0;
      const unrealizedPnlTwd = marketPriceTrade > 0 ? estimatedSellTwd - costBasisTwd : 0;
      const unrealizedReturnPct = costBasisTwd > 0 ? (unrealizedPnlTwd / costBasisTwd) * 100 : 0;
      const realized = realizedByKey.get(key) || { trade: 0, twd: 0, currency };

      if (shares > 0) {
        holdingRows.push({
          key,
          market,
          symbol: detailedLots[0]?.symbol || key.split(':')[1],
          companyName: priceRow?.companyName || detailedLots[0]?.companyName || key.split(':')[1],
          tradeCurrency: currency,
          shares,
          avgCostTrade: shares > 0 ? costBasisTrade / shares : 0,
          costBasisTrade,
          costBasisTwd,
          marketPriceTrade,
          marketValueTrade,
          marketValueTwd,
          unrealizedPnlTrade,
          unrealizedPnlTwd,
          unrealizedReturnPct,
          realizedPnlTrade: realized.trade,
          realizedPnlTwd: realized.twd,
          currentFxRateToTwd
        });
      }
    });

    return {
      issues,realizedEvents,
      holdings: holdingRows.sort((a, b) => b.marketValueTwd - a.marketValueTwd),
      totalRealizedPnlTwd: Array.from(realizedByKey.values()).reduce((sum, item) => sum + item.twd, 0),
      totalUnrealizedPnlTwd: holdingRows.reduce((sum, holding) => sum + holding.unrealizedPnlTwd, 0),
      totalRealizedPnlUsd: Array.from(realizedByKey.values())
        .filter((item) => item.currency === 'USD')
        .reduce((sum, item) => sum + item.trade, 0),
      totalUnrealizedPnlUsd: holdingRows.filter((item) => item.market === 'US').reduce((sum, holding) => sum + holding.unrealizedPnlTrade, 0),
      lotDetailsByKey: lotDetailsMap
    };
}
