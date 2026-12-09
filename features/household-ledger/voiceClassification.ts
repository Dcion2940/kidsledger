import {activeSubs, isIncomeCategory, type LedgerCategory} from "./types";
import {suggestReceiptCategory} from "./receipts";
const key = (value: unknown) => typeof value === "string" ? value.normalize("NFKC").trim().toLowerCase() : "";
/** Only supplement an incomplete model choice; a valid pair and confirmed memory take priority. */
export function classifyVoiceItem(name: string, category: unknown, subcategory: unknown, all: LedgerCategory[]) {
  const catalog = all.filter(c => !c.archived && !isIncomeCategory(c.id, all));
  const parents = catalog.filter(c => key(c.id) === key(category) || key(c.name) === key(category));
  const parent = parents.length === 1 ? parents[0] : undefined;
  const selectedSub = parent && activeSubs(parent).find(s => key(s) === key(subcategory));
  if (parent && selectedSub) return {category: parent.id, subcategory: selectedSub};
  if (parent && !activeSubs(parent).length && !key(subcategory)) return {category:parent.id,subcategory:""};
  // Specific prepared meals precede raw-food rules (e.g. 牛肉麵 is a meal, 牛肉 is an ingredient).
  const rules: [RegExp,string,string][] = [
    [/奶粉|嬰兒配方奶|婴儿配方奶/,"baby","奶粉"],
    [/尿布|尿不濕|尿不湿/,"baby","尿不濕"],
    [/洗面乳|洗面奶/,"beauty","洗面乳"],
    [/早餐|午餐|中餐|晚餐|早飯|早饭|午飯|午饭|晚飯|晚饭|早午餐|便當|便当|餐費|餐费|牛肉麵|牛肉面|雞肉飯|鸡肉饭|火鍋|火锅|自助餐/,"food","三餐"],
    [/高鐵|高铁|台鐵|台铁|火車|火车/,"transport","火車"],
    [/捷運|捷运|地鐵|地铁|公車|公交/,"transport","公車地鐵"],
    [/計程車|计程车|出租車|出租车|叫車|叫车|搭車|搭车|打車|打车|uber|taxi/i,"transport","叫車"],
    [/加油|汽油|柴油/,"transport","加油"],
    [/房租|租金/,"housing","房租"],
    [/水費|水费|電費|电费|瓦斯費|瓦斯费|管理費|管理费/,"housing","物業水電"],
    [/理髮|理发|剪髮|剪发/,"daily","理髮"],
    [/看診|看诊|看醫生|看医生|掛號|挂号|門診|门诊/,"health","就診"],
    [/藥品|药品|買藥|买药|感冒藥|感冒药/,"health","藥品"],
    [/電影票|电影票|看電影|看电影/,"fun","電影"],
    [/netflix|disney\+|youtube premium|串流訂閱|串流订阅/i,"subscription","影片會員"],
    [/買書|买书|教科書|教科书/,"learning","書籍"],
  ];
  const candidates = rules.filter(([pattern]) => pattern.test(name)).flatMap(([,id,sub]) => {
    const c=catalog.find(c=>c.id===id);
    return c && activeSubs(c).includes(sub) ? [{category:id,subcategory:sub}] : [];
  });
  const unique = new Map(candidates.map(c=>[c.category+"/"+c.subcategory,c]));
  // Multiple concrete expense kinds in a single item are ambiguous, never pick an arbitrary first match.
  if (unique.size === 1) return [...unique.values()][0];
  if (!unique.size) {
    const common=suggestReceiptCategory(name,catalog);
    if (common) return common;
  }
  // An exact subcategory is sufficient only when it has a unique active parent.
  if (key(subcategory)) {
    const matches=catalog.flatMap(c=>activeSubs(c).filter(s=>key(s)===key(subcategory)).map(s=>({category:c.id,subcategory:s})));
    if (matches.length===1 && (!parent || matches[0].category===parent.id)) return matches[0];
  }
  if (parent && activeSubs(parent).length===1) return {category:parent.id,subcategory:activeSubs(parent)[0]};
  return {category:parent?.id || "",subcategory:""};
}
