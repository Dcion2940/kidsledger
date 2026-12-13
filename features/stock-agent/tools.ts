const shared = {
 ownerId:{type:'string',description:'持有人ID；先查總覽取得。省略代表授權的全家股票。'},
 market:{type:'string',enum:['TW','US']},
 symbol:{type:'string',description:'股票代號，例如2330或AAPL；同代號跨市場時須指定market。'},
};
export const stockTools = [
 {name:'stocks_portfolio',description:'查詢KidsLedger目前持倉、每筆買入剩餘部位、成本及已／未實現損益。沿用網站費用及FIFO／指定批次規則。資料是保存的行情快照，需說明時間與warnings；不可把缺行情當0損益。',inputSchema:{type:'object',properties:shared,additionalProperties:false}},
 {name:'stocks_trades',description:'查詢股票成交紀錄。from/to為含首尾的YYYY-MM-DD；有nextOffset必須續查才可宣稱完整期間統計。交易金額已含原記帳費用，勿再次扣費。',inputSchema:{type:'object',properties:{...shared,from:{type:'string',format:'date'},to:{type:'string',format:'date'},offset:{type:'integer',minimum:0,maximum:10000},limit:{type:'integer',minimum:1,maximum:200}},additionalProperties:false}},
 {name:'stocks_prices',description:'查詢網站已保存股價、幣別、估值匯率及更新時間；唯讀，不啟動同步，不是即時報價。',inputSchema:{type:'object',properties:shared,additionalProperties:false}},
].map(t=>({...t,annotations:{readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false}}));
