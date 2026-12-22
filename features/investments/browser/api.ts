import type { Investment, Price } from '../../../types';
import { normalizeInvestment, normalizePrice } from '../../../utils/investments';

export const getSavedInvestments = (): Investment[] => {
  try {
    return (JSON.parse(localStorage.getItem('investments') || '[]') as any[])
      .map(normalizeInvestment)
      .filter((item) => item.id);
  } catch {
    return [];
  }
};

export const getSavedPrices = (): Price[] => {
  try {
    return (JSON.parse(localStorage.getItem('prices') || '[]') as any[])
      .map(normalizePrice)
      .filter((item) => item.symbol);
  } catch {
    return [];
  }
};

export const loadInvestmentsFromApi = async (): Promise<Investment[]> => {
  const normalize = (items: any[]) =>
    items.map(normalizeInvestment).filter((item) => Boolean(item.id)) as Investment[];

  try {
    const response = await fetch('/api/investments');
    if (!response.ok) {
      throw new Error(`Investments API ${response.status}`);
    }

    const data = await response.json();
    const d1Investments = normalize(Array.isArray(data?.investments) ? data.investments : []);
    if (!d1Investments.length) {
      const localInvestments = getSavedInvestments().filter((item) => item.id);
      if (localInvestments.length) {
        const bootstrapResponse = await fetch('/api/investments/bulk-upsert', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ items: localInvestments })
        });
        if (!bootstrapResponse.ok) {
          const bootstrapData = await bootstrapResponse.json().catch(() => ({}));
          throw new Error(bootstrapData?.error || `Investments bootstrap ${bootstrapResponse.status}`);
        }
        const sortedLocalInvestments = [...localInvestments].sort(
          (a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
        );
        localStorage.setItem('investments', JSON.stringify(sortedLocalInvestments));
        return sortedLocalInvestments;
      }
    }

    localStorage.setItem('investments', JSON.stringify(d1Investments));
    return d1Investments;
  } catch (error) {
    console.warn('Unable to load D1 investments, fallback to local cache.', error);
    return getSavedInvestments();
  }
};

export const loadPricesFromApi = async (): Promise<Price[]> => {
  try {
    const response = await fetch('/api/prices');
    if (!response.ok) {
      throw new Error(`Prices API ${response.status}`);
    }

    const data = await response.json();
    if (!Array.isArray(data?.prices)) {
      throw new Error('Invalid prices payload');
    }

    const normalized = data.prices
      .map(normalizePrice)
      .filter((item: Price) => item.symbol);

    localStorage.setItem('prices', JSON.stringify(normalized));
    return normalized;
  } catch (error) {
    console.warn('Unable to load D1 prices, fallback to local cache.', error);
    return getSavedPrices();
  }
};

export const createInvestmentInD1 = async (investment: Investment) => {
  const response = await fetch('/api/investments', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(investment)
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || `Investments API ${response.status}`);
  }
};

export const updateInvestmentInD1 = async (investment: Investment) => {
  const response = await fetch(`/api/investments/${encodeURIComponent(investment.id)}`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(investment)
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || `Investments API ${response.status}`);
  }
};

export const deleteInvestmentInD1 = async (id: string) => {
  const response = await fetch(`/api/investments/${encodeURIComponent(id)}`, {
    method: 'DELETE'
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.error || `Investments API ${response.status}`);
  }
};

export const ensurePriceInD1 = async (price: Pick<Price, 'symbol' | 'companyName' | 'market' | 'currency' | 'fxRateToTwd'>) => {
  try {
    const response = await fetch('/api/prices/ensure', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        symbol: price.symbol,
        companyName: price.companyName || '',
        market: price.market || 'TW',
        currency: price.currency || 'TWD',
        fxRateToTwd: price.fxRateToTwd || 0
      })
    });

    if (!response.ok) {
      throw new Error(`Prices ensure API ${response.status}`);
    }
  } catch (error) {
    console.warn('Unable to ensure D1 price row.', error);
  }
};

export const requestPriceSync = async (actorEmail: string) => {
  const response = await fetch('/api/prices/sync', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-kidsledger-user-email': actorEmail
    }
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data?.error || `Price sync API ${response.status}`);
  }

  return data;
};
