import { useState } from 'react';
import type { Investment, Price } from '../../../types';
import { getInvestmentLookupKey } from '../../../utils/investments';
import { validateInvestmentSequence } from '../validateInvestmentSequence';
import {
  createInvestmentInD1, updateInvestmentInD1, deleteInvestmentInD1, ensurePriceInD1,
  getSavedInvestments, getSavedPrices, loadInvestmentsFromApi, loadPricesFromApi, requestPriceSync
} from './api';

interface Options {
  actorEmail?: string;
  reportSync: (status: 'idle' | 'syncing' | 'success' | 'error', error: string | null) => void;
}

export const useInvestments = ({ actorEmail, reportSync }: Options) => {
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [prices, setPrices] = useState<Price[]>([]);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [isUpdatingPrices, setIsUpdatingPrices] = useState(false);
  const [, setPriceUpdateNotice] = useState<string | null>(null);
  const [, setPriceUpdateError] = useState<string | null>(null);

  const applyInitialInvestments = (rows: Investment[]) => setInvestments(rows.filter(row => row.id));
  const reloadPrices = async () => {
    const loadedPrices = await loadPricesFromApi();
    const validPrices = loadedPrices.filter((p) => p.symbol);
    setPrices(validPrices);
    localStorage.setItem('prices', JSON.stringify(validPrices));
  };
  const restoreCachedSnapshots = () => {
    setInvestments(getSavedInvestments());
    setPrices(getSavedPrices());
  };

  const saveEdit = async () => {
    if (!editingInvestment) return;

    const validationError = validateInvestmentSequence(
      investments.map(i => i.id === editingInvestment.id ? editingInvestment : i),
      editingInvestment.childId
    );
    if (validationError) {
      alert(validationError);
      return;
    }

    const updated = investments.map(i => i.id === editingInvestment.id ? editingInvestment : i);
    setInvestments(updated);
    localStorage.setItem('investments', JSON.stringify(updated));
    try {
      await updateInvestmentInD1(editingInvestment);
      reportSync('success', null);
    } catch (error) {
      console.error('Update investment in D1 failed:', error);
      reportSync('error', error instanceof Error ? error.message : '投資更新同步到 D1 失敗');
    }
    setEditingInvestment(null);
  };

  const deleteInvestment = async (id: string) => {
    const updated = investments.filter(i => i.id !== id);

    const deletedItem = investments.find((i) => i.id === id);
    if (deletedItem) {
      const validationError = validateInvestmentSequence(updated, deletedItem.childId);
      if (validationError) {
        alert(`無法刪除此筆紀錄：${validationError}`);
        return;
      }
    }

    setInvestments(updated);
    localStorage.setItem('investments', JSON.stringify(updated));
    try {
      await deleteInvestmentInD1(id);
      reportSync('success', null);
    } catch (error) {
      console.error('Delete investment in D1 failed:', error);
      reportSync('error', error instanceof Error ? error.message : '投資刪除同步到 D1 失敗');
    }
  };

  const addInvestment = async (inv: Investment) => {
    const candidate = [inv, ...investments];
    const validationError = validateInvestmentSequence(candidate, inv.childId);
    if (validationError) {
      throw new Error(validationError);
    }

    const normalizedSymbol = inv.symbol.toUpperCase();
    const priceLookupKey = getInvestmentLookupKey(inv.market || 'TW', normalizedSymbol);
    const shouldCreatePrice =
      inv.action === 'BUY' &&
      normalizedSymbol &&
      !prices.some((price) => getInvestmentLookupKey(price.market || 'TW', price.symbol) === priceLookupKey);

    setInvestments(candidate);
    localStorage.setItem('investments', JSON.stringify(candidate));

    if (shouldCreatePrice) {
      const newPrice: Price = {
        symbol: normalizedSymbol,
        companyName: inv.companyName || normalizedSymbol,
        market: inv.market,
        currency: inv.tradeCurrency,
        price: 0,
        fxRateToTwd: inv.market === 'US' ? inv.fxRateToTwd || 0 : 1,
        updatedAt: ''
      };
      const updatedPrices = [...prices, newPrice];
      setPrices(updatedPrices);
      localStorage.setItem('prices', JSON.stringify(updatedPrices));
      await ensurePriceInD1({
        symbol: normalizedSymbol,
        companyName: inv.companyName || normalizedSymbol,
        market: inv.market,
        currency: inv.tradeCurrency,
        fxRateToTwd: inv.market === 'US' ? inv.fxRateToTwd || 0 : 1
      });
    }

    try {
      await createInvestmentInD1(inv);
      reportSync('success', null);
    } catch (error) {
      console.error('Create investment in D1 failed:', error);
      reportSync('error', error instanceof Error ? error.message : '投資同步到 D1 失敗');
    }
  };

  const refreshPrices = async () => {
    if (!actorEmail) {
      setPriceUpdateError('請先登入後再更新股價');
      setPriceUpdateNotice(null);
      reportSync('error', '請先登入後再更新股價');
      return;
    }

    try {
      setIsUpdatingPrices(true);
      setPriceUpdateError(null);
      setPriceUpdateNotice(null);
      reportSync('syncing', null);

      const data = await requestPriceSync(actorEmail);

      await reloadPrices();

      const updated = Math.max(0, Number(data?.updated || 0));
      const checkedAt = String(data?.checkedAt || '');
      const checkedLabel = checkedAt ? new Date(checkedAt).toLocaleString('zh-TW', { hour12: false }) : '';

      if (data?.skipped === true) {
        const reason = String(data?.reason || '條件不符，略過更新');
        setPriceUpdateNotice(checkedLabel ? `${reason}，檢查時間：${checkedLabel}` : reason);
      } else {
        setPriceUpdateNotice(checkedLabel ? `股價更新完成，共更新 ${updated} 檔，時間：${checkedLabel}` : `股價更新完成，共更新 ${updated} 檔`);
      }
      reportSync('success', null);
    } catch (error) {
      const message = error instanceof Error ? error.message : '股價更新失敗';
      setPriceUpdateError(message);
      setPriceUpdateNotice(null);
      reportSync('error', message);
    } finally {
      setIsUpdatingPrices(false);
    }
  };

  return {
    investments, prices, editingInvestment, isUpdatingPrices,
    loadInvestmentsForInit: loadInvestmentsFromApi, applyInitialInvestments, reloadPrices, restoreCachedSnapshots,
    openEdit: (row: Investment) => setEditingInvestment(row),
    changeEdit: (draft: Investment) => setEditingInvestment(draft),
    cancelEdit: () => setEditingInvestment(null),
    saveEdit, addInvestment, deleteInvestment, refreshPrices
  };
};
