import type { Ref } from 'react';
import { Pencil } from 'lucide-react';
import type { Investment } from '../../types';
import { DEFAULT_US_BROKER, DEFAULT_US_ORDER_CHANNEL, calculateNetAmountTwd, calculateTradeTotal } from '../../utils/investments';

interface Props {
  draft: Investment;
  onChange: (draft: Investment) => void;
  onSave: () => void;
  onCancel: () => void;
  titleRef: Ref<HTMLHeadingElement>;
}

export const InvestmentEditDialog = ({ draft, onChange, onSave, onCancel, titleRef }: Props) => (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-4">
      <form
        onSubmit={event => { event.preventDefault(); onSave(); }}
        className="mx-auto flex min-h-full w-full max-w-2xl items-start justify-center py-3 sm:items-center sm:py-4"
      >
        <div className="flex w-full max-h-[calc(100dvh-1.5rem)] flex-col overflow-hidden rounded-[2.5rem] bg-white shadow-2xl sm:max-h-[90vh] sm:rounded-[3rem] [overscroll-behavior:contain]">
        <div className="px-6 pb-4 pt-6 sm:px-10 sm:pb-5 sm:pt-8">
          <h2 ref={titleRef} tabIndex={-1} className="flex items-center gap-3 text-2xl font-black text-slate-800"><Pencil className="text-orange-600" /> 編輯成交紀錄</h2>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 sm:px-10 sm:pb-8">
        <div className="grid grid-cols-2 gap-6">
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">市場</label>
            <select value={draft.market} onChange={e => {
              const market = e.target.value as 'TW' | 'US';
              const tradeCurrency = market === 'US' ? 'USD' : 'TWD';
              const fxRateToTwd = market === 'US'
                ? Number(draft.fxRateToTwd || 0)
                : 1;
              const totalAmount = calculateTradeTotal({
                market,
                quantity: draft.quantity,
                price: draft.price,
                action: draft.action,
                feeAmount: Number(draft.feeAmount || 0),
                broker: market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
              });
              onChange({
                ...draft,
                market,
                broker: market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC',
                tradeCurrency,
                settlementCurrency: 'TWD',
                feeCurrency: tradeCurrency,
                fxRateToTwd,
                totalAmount,
                netAmountTwd: calculateNetAmountTwd({ market, totalAmount, fxRateToTwd })
              });
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none">
              <option value="TW">台股</option>
              <option value="US">美股</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">代碼</label>
            <input type="text" value={draft.symbol} onChange={e => onChange({...draft, symbol: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">動作</label>
            <select value={draft.action} onChange={e => {
              const action = e.target.value as 'BUY' | 'SELL';
              const totalAmount = calculateTradeTotal({
                market: draft.market,
                quantity: draft.quantity,
                price: draft.price,
                action,
                feeAmount: Number(draft.feeAmount || 0),
                broker: draft.market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: draft.market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
              });
              onChange({
                ...draft,
                action,
                totalAmount,
                netAmountTwd: calculateNetAmountTwd({
                  market: draft.market,
                  totalAmount,
                  fxRateToTwd: draft.market === 'US' ? draft.fxRateToTwd : 1
                })
              });
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none">
              <option value="BUY">買入</option>
              <option value="SELL">賣出</option>
            </select>
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">股數</label>
            <input type="number" value={draft.quantity} onChange={e => {
              const q = Number(e.target.value);
              const totalAmount = calculateTradeTotal({
                market: draft.market,
                quantity: q,
                price: draft.price,
                action: draft.action,
                feeAmount: Number(draft.feeAmount || 0),
                broker: draft.market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: draft.market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
              });
              onChange({
                ...draft,
                quantity: q,
                totalAmount,
                netAmountTwd: calculateNetAmountTwd({
                  market: draft.market,
                  totalAmount,
                  fxRateToTwd: draft.market === 'US' ? draft.fxRateToTwd : 1
                })
              });
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">單價</label>
            <input type="number" value={draft.price} onChange={e => {
              const p = Number(e.target.value);
              const totalAmount = calculateTradeTotal({
                market: draft.market,
                quantity: draft.quantity,
                price: p,
                action: draft.action,
                feeAmount: Number(draft.feeAmount || 0),
                broker: draft.market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: draft.market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
              });
              onChange({
                ...draft,
                price: p,
                totalAmount,
                netAmountTwd: calculateNetAmountTwd({
                  market: draft.market,
                  totalAmount,
                  fxRateToTwd: draft.market === 'US' ? draft.fxRateToTwd : 1
                })
              });
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">手續費</label>
            <input type="number" value={draft.feeAmount || 0} onChange={e => {
              const feeAmount = Number(e.target.value);
              const totalAmount = calculateTradeTotal({
                market: draft.market,
                quantity: draft.quantity,
                price: draft.price,
                action: draft.action,
                feeAmount,
                broker: draft.market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: draft.market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC'
              });
              onChange({
                ...draft,
                feeAmount,
                totalAmount,
                netAmountTwd: calculateNetAmountTwd({
                  market: draft.market,
                  totalAmount,
                  fxRateToTwd: draft.market === 'US' ? draft.fxRateToTwd : 1
                })
              });
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          {draft.market === 'US' && (
            <div>
              <label className="text-xs font-black text-slate-400 uppercase mb-2 block">匯率</label>
              <input type="number" step="0.001" value={draft.fxRateToTwd || 0} onChange={e => {
                const fxRateToTwd = Number(e.target.value);
                onChange({
                  ...draft,
                  fxRateToTwd,
                  netAmountTwd: calculateNetAmountTwd({
                    market: draft.market,
                    totalAmount: draft.totalAmount,
                    fxRateToTwd
                  })
                });
              }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
            </div>
          )}
          <div className="col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">成交總額 (含手續費)</label>
            <input type="number" value={draft.totalAmount} onChange={e => {
              const totalAmount = Number(e.target.value);
              onChange({
                ...draft,
                totalAmount,
                netAmountTwd: calculateNetAmountTwd({
                  market: draft.market,
                  totalAmount,
                  fxRateToTwd: draft.market === 'US' ? draft.fxRateToTwd : 1
                })
              });
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div className="col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">台幣成本 / 入帳</label>
            <input type="number" value={draft.netAmountTwd || 0} onChange={e => onChange({...draft, netAmountTwd: Number(e.target.value)})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div className="col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">日期</label>
            <input type="date" value={draft.date} onChange={e => onChange({...draft, date: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
        </div>
        </div>
        <div className="border-t border-slate-100 bg-white px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-10 sm:pb-6">
        <div className="flex gap-4">
          <button type="button" onClick={() => onCancel()} className="flex-1 py-5 font-black text-slate-400">取消</button>
          <button type="submit" className="flex-1 bg-gray-900 text-white py-5 rounded-2xl font-black">儲存修改</button>
        </div>
        </div>
        </div>
      </form>
    </div>
);
