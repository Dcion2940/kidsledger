import { useId, useState, type Ref } from 'react';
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

const numericLabels = {
  quantity: '股數',
  price: '單價',
  feeAmount: '手續費',
  fxRateToTwd: '匯率',
  totalAmount: '成交總額 (含手續費)',
  netAmountTwd: '台幣成本 / 入帳'
};
type NumericField = keyof typeof numericLabels;
type NumericText = Partial<Record<NumericField, string>>;

const readNumber = (field: NumericField, input: string): number | undefined => {
  const text = input.trim();
  if (field === 'feeAmount' && text === '') return 0;
  if (!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return;
  const value = Number(text);
  if (!Number.isFinite(value)) return;
  if ((field === 'quantity' || field === 'price' || field === 'fxRateToTwd') && value <= 0) return;
  if ((field === 'feeAmount' || field === 'netAmountTwd') && value < 0) return;
  return value;
};

const inputClass = 'w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none';

export const InvestmentEditDialog = ({ draft, onChange, onSave, onCancel, titleRef }: Props) => {
  const fieldId = useId();
  const [text, setText] = useState<NumericText>({});
  const [submitted, setSubmitted] = useState(false);
  const shownValue = (field: NumericField, values = text, trade = draft) =>
    values[field] ?? String(trade[field] ?? 0);
  const read = (field: NumericField, values = text, trade = draft) =>
    readNumber(field, shownValue(field, values, trade));
  const invalidField = (Object.keys(numericLabels) as NumericField[]).find(field =>
    (field !== 'fxRateToTwd' || draft.market === 'US') && read(field) === undefined
  );

  const recalculate = (trade: Investment, values: NumericText, updateTotal: boolean) => {
    // A formula may refresh a valid amount, but it must not replace a field the user cleared.
    if (updateTotal) {
      const quantity = read('quantity', values, trade);
      const price = read('price', values, trade);
      const feeAmount = read('feeAmount', values, trade);
      if (quantity === undefined || price === undefined || feeAmount === undefined) return;
      trade.totalAmount = calculateTradeTotal({ ...trade, quantity, price, feeAmount });
      if (values.totalAmount === undefined || read('totalAmount', values, trade) !== undefined) {
        delete values.totalAmount;
      }
    }
    const totalAmount = read('totalAmount', values, trade);
    const fxRateToTwd = trade.market === 'US' ? read('fxRateToTwd', values, trade) : 1;
    if (totalAmount === undefined || fxRateToTwd === undefined) return;
    trade.netAmountTwd = calculateNetAmountTwd({ market: trade.market, totalAmount, fxRateToTwd });
    if (values.netAmountTwd === undefined || read('netAmountTwd', values, trade) !== undefined) {
      delete values.netAmountTwd;
    }
  };

  const changeNumber = (field: NumericField, input: string) => {
    const values = { ...text, [field]: input };
    const value = readNumber(field, input);
    if (value !== undefined) {
      const trade = { ...draft, [field]: value };
      if (field !== 'netAmountTwd') {
        recalculate(trade, values, field === 'quantity' || field === 'price' || field === 'feeAmount');
      }
      onChange(trade);
    }
    setText(values);
  };

  const numberField = (field: NumericField, className?: string) => (
    <div className={className}>
      <label htmlFor={fieldId + field} className="text-xs font-black text-slate-400 uppercase mb-2 block">{numericLabels[field]}</label>
      <input id={fieldId + field} type="text" inputMode="decimal" value={shownValue(field)}
        aria-invalid={submitted && read(field) === undefined}
        onChange={e => changeNumber(field, e.target.value)} className={inputClass} />
    </div>
  );

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-slate-900/60 p-3 backdrop-blur-sm sm:p-4">
      <form
        onSubmit={event => {
          event.preventDefault();
          setSubmitted(true);
          if (!invalidField) onSave();
        }}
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
              const values = { ...text };
              const next = {
                ...draft,
                market,
                broker: market === 'US' ? DEFAULT_US_BROKER : '',
                orderChannel: market === 'US' ? DEFAULT_US_ORDER_CHANNEL : 'ELECTRONIC' as const,
                tradeCurrency,
                settlementCurrency: 'TWD' as const,
                feeCurrency: tradeCurrency,
                fxRateToTwd: market === 'US' ? draft.fxRateToTwd ?? 0 : 1
              } satisfies Investment;
              if (market === 'TW') delete values.fxRateToTwd;
              recalculate(next, values, true);
              setText(values);
              onChange(next);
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
              const values = { ...text };
              const next = { ...draft, action };
              recalculate(next, values, true);
              setText(values);
              onChange(next);
            }} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none">
              <option value="BUY">買入</option>
              <option value="SELL">賣出</option>
            </select>
          </div>
          {numberField('quantity')}
          {numberField('price')}
          {numberField('feeAmount')}
          {draft.market === 'US' && numberField('fxRateToTwd')}
          {numberField('totalAmount', 'col-span-2')}
          {numberField('netAmountTwd', 'col-span-2')}
          <div className="col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">日期</label>
            <input type="date" value={draft.date} onChange={e => onChange({...draft, date: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
        </div>
        </div>
        <div className="border-t border-slate-100 bg-white px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-10 sm:pb-6">
        {submitted && invalidField && <p role="alert" className="mb-2 text-sm font-bold text-red-700">請輸入有效的{numericLabels[invalidField]}</p>}
        <div className="flex gap-4">
          <button type="button" onClick={() => onCancel()} className="flex-1 py-5 font-black text-slate-400">取消</button>
          <button type="submit" className="flex-1 bg-gray-900 text-white py-5 rounded-2xl font-black">儲存修改</button>
        </div>
        </div>
        </div>
      </form>
    </div>
  );
};
