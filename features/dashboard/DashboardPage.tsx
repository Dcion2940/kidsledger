import { ArrowDownCircle, ArrowUpCircle, Pencil, Sparkles, Trash2 } from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { TransactionType, type Transaction } from '../../types';
import type { DashboardSummary } from './summary';
import TransactionForm from './TransactionForm';

interface Props {
  summary: DashboardSummary;
  selectedChildId: string;
  aiMentorEnabled: boolean;
  advice: string | null;
  loadingAdvice: boolean;
  onRequestAdvice: () => void;
  onAdd: (transaction: Transaction) => void;
  onEdit: (transaction: Transaction) => void;
  onDelete: (id: string) => void;
}

export function DashboardPage({
  summary, selectedChildId, aiMentorEnabled, advice, loadingAdvice,
  onRequestAdvice, onAdd, onEdit, onDelete
}: Props) {
  const {
    transactions: childTransactions, income, expense, balance,
    investedInMarket, assetDistributionData, assetDistributionTotal
  } = summary;

  return (
    <div className="space-y-10">
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        <div className="bg-gradient-to-br from-blue-600 to-indigo-700 p-8 rounded-[2.5rem] text-white shadow-xl">
          <p className="text-blue-100 text-sm font-bold mb-2 uppercase tracking-widest">可用餘額</p>
          <h4 className="text-4xl font-black">${Math.round(balance).toLocaleString()}</h4>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">累積收入</p>
          <h4 className="text-3xl font-black text-slate-800">${Math.round(income).toLocaleString()}</h4>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">累積支出</p>
          <h4 className="text-3xl font-black text-slate-800">${Math.round(expense).toLocaleString()}</h4>
        </div>
        <div className="bg-white p-8 rounded-[2.5rem] shadow-sm border border-slate-100">
          <p className="text-slate-400 text-sm font-bold uppercase tracking-widest">股票總市值</p>
          <h4 className="text-3xl font-black text-slate-800">${Math.round(investedInMarket).toLocaleString()}</h4>
        </div>
      </div>

      {aiMentorEnabled && (
        <div className="bg-white rounded-[3rem] p-10 shadow-sm border border-slate-100 flex items-center gap-8 flex-wrap lg:flex-nowrap">
          <div className="bg-blue-50 p-4 rounded-3xl">
            <Sparkles className="w-8 h-8 text-blue-600" />
          </div>
          <div className="flex-1 min-w-[300px]">
            <h3 className="text-xl font-black text-slate-800 mb-1">AI 導師建議</h3>
            <p className="text-slate-500 font-medium leading-relaxed">{advice || "讓 AI 幫你看看這個月的表現！點擊右側按鈕開始分析。"}</p>
          </div>
          <button
            onClick={onRequestAdvice}
            className="bg-blue-600 text-white px-8 py-4 rounded-2xl font-black hover:bg-blue-700 transition shadow-lg shadow-blue-100 active:scale-95 disabled:opacity-50"
            disabled={loadingAdvice}
          >
            {loadingAdvice ? '分析中...' : '獲取建議'}
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10">
        <div className="lg:col-span-9 space-y-10">
          <TransactionForm childId={selectedChildId} onAdd={onAdd} />

          <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100">
            <h3 className="text-xl font-black text-slate-800 mb-8">帳目流水歷史</h3>
            <div className="space-y-4">
              {childTransactions.length === 0 ? (
                <div className="py-20 text-center text-slate-300 font-bold italic">尚無記帳紀錄</div>
              ) : (
                childTransactions.map((t) => (
                  <div key={t.id} className="flex items-start gap-3 p-4 sm:p-6 hover:bg-slate-50 rounded-3xl transition group">
                    <div className={`p-3 sm:p-4 rounded-2xl -ml-3 sm:ml-0 shrink-0 ${t.type === TransactionType.INCOME ? 'bg-emerald-100 text-emerald-600' : 'bg-rose-100 text-rose-600'}`}>
                      {t.type === TransactionType.INCOME ? <ArrowUpCircle /> : <ArrowDownCircle />}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="sm:hidden space-y-2.5">
                        <p className="font-black text-slate-800 text-lg leading-snug break-words">
                          {t.description}
                        </p>
                        <p className="text-xs text-slate-400 font-bold uppercase leading-relaxed break-words">
                          {t.date} • {t.category}
                        </p>
                        <div className="flex items-center justify-between gap-3 pt-1">
                          <span className={`font-mono font-black text-2xl whitespace-nowrap ${t.type === TransactionType.INCOME ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {t.type === TransactionType.EXPENSE ? '-' : '+'}${t.amount.toLocaleString()}
                          </span>
                          <div className="flex gap-2 shrink-0">
                            <button onClick={() => onEdit(t)} className="p-2 text-slate-400 hover:text-blue-600 bg-white rounded-xl shadow-sm border border-slate-100">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (!window.confirm(`確定要刪除「${t.description}」這筆帳目嗎？此動作無法撤回。`)) {
                                  return;
                                }
                                onDelete(t.id);
                              }}
                              className="p-2 text-slate-400 hover:text-rose-600 bg-white rounded-xl shadow-sm border border-slate-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>

                      <div className="hidden sm:flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="font-black text-slate-800 text-lg leading-tight break-words">{t.description}</p>
                          <p className="text-xs text-slate-400 font-bold uppercase break-words">{t.date} • {t.category}</p>
                        </div>
                        <div className="flex flex-col items-end gap-2 shrink-0 ml-2">
                          <span className={`font-mono font-black text-xl sm:text-2xl whitespace-nowrap ${t.type === TransactionType.INCOME ? 'text-emerald-600' : 'text-rose-600'}`}>
                            {t.type === TransactionType.EXPENSE ? '-' : '+'}${t.amount.toLocaleString()}
                          </span>
                          <div className="flex gap-2 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 transition">
                            <button onClick={() => onEdit(t)} className="p-2 text-slate-400 hover:text-blue-600 bg-white rounded-xl shadow-sm border border-slate-100">
                              <Pencil className="w-4 h-4" />
                            </button>
                            <button
                              onClick={() => {
                                if (!window.confirm(`確定要刪除「${t.description}」這筆帳目嗎？此動作無法撤回。`)) {
                                  return;
                                }
                                onDelete(t.id);
                              }}
                              className="p-2 text-slate-400 hover:text-rose-600 bg-white rounded-xl shadow-sm border border-slate-100"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-3">
          <div className="bg-white p-10 rounded-[3rem] shadow-sm border border-slate-100 h-fit">
            <div className="text-center">
              <h3 className="text-xl font-black text-slate-800 uppercase tracking-widest">資產分布（現值）</h3>
              <p className="mt-2 text-sm font-semibold text-slate-400">看現在這些資產值多少</p>
            </div>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={assetDistributionData} innerRadius={60} outerRadius={80} paddingAngle={5} dataKey="value">
                    {assetDistributionData.map((item) => (
                      <Cell key={item.name} fill={item.color} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value: number) => `${Math.round(Number(value) || 0).toLocaleString()}`} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className="mt-6 space-y-3">
              {assetDistributionData.map((item) => {
                const percent = assetDistributionTotal > 0 ? ((item.value / assetDistributionTotal) * 100).toFixed(1) : '0.0';
                return (
                  <div key={item.name} className="flex items-center justify-between text-sm font-bold text-slate-600 gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ backgroundColor: item.color }} />
                      <span className="truncate">{item.name}</span>
                    </div>
                    <span className="whitespace-nowrap">{percent}%</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
