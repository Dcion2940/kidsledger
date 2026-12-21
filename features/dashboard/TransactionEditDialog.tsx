import { Pencil } from 'lucide-react';
import { TransactionType, type Transaction } from '../../types';

interface Props {
  draft: Transaction;
  onChange: (transaction: Transaction) => void;
  onCancel: () => void;
  onSave: () => void;
}

export function TransactionEditDialog({ draft, onChange, onCancel, onSave }: Props) {
  return (
    <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[60] flex items-center justify-center p-4">
      <form onSubmit={(event) => {
        event.preventDefault();
        onSave();
      }} className="bg-white rounded-[3rem] shadow-2xl p-10 max-w-lg w-full space-y-6">
        <h2 className="text-2xl font-black text-slate-800 flex items-center gap-3"><Pencil className="text-blue-600" /> 編輯帳目</h2>
        <div className="grid grid-cols-2 gap-6">
          <div className="col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">收支類型</label>
            <div className="flex gap-2">
              <button type="button" onClick={() => onChange({...draft, type: TransactionType.INCOME})} className={`flex-1 py-3 rounded-xl font-black ${draft.type === TransactionType.INCOME ? 'bg-emerald-500 text-white' : 'bg-slate-100 text-slate-400'}`}>💰 收入</button>
              <button type="button" onClick={() => onChange({...draft, type: TransactionType.EXPENSE})} className={`flex-1 py-3 rounded-xl font-black ${draft.type === TransactionType.EXPENSE ? 'bg-rose-500 text-white' : 'bg-slate-100 text-slate-400'}`}>💸 支出</button>
            </div>
          </div>
          <div className="col-span-2">
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">項目名稱</label>
            <input type="text" value={draft.description} onChange={e => onChange({...draft, description: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">金額</label>
            <input type="number" value={draft.amount || ''} onChange={e => onChange({...draft, amount: e.target.value === '' ? 0 : Number(e.target.value)})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
          <div>
            <label className="text-xs font-black text-slate-400 uppercase mb-2 block">日期</label>
            <input type="date" value={draft.date} onChange={e => onChange({...draft, date: e.target.value})} className="w-full bg-slate-50 border-2 border-slate-100 rounded-2xl p-4 font-black text-slate-900 focus:outline-none" />
          </div>
        </div>
        <div className="flex gap-4">
          <button type="button" onClick={onCancel} className="flex-1 py-5 font-black text-slate-400">取消</button>
          <button type="submit" className="flex-1 bg-gray-900 text-white py-5 rounded-2xl font-black">儲存修改</button>
        </div>
      </form>
    </div>
  );
}
