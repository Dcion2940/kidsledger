// Stable, server-safe semantic keys. Rendering lives in categoryIcons.tsx.
export const subcategoryIcons = {
  三餐: ["Soup", "sand"],
  柴米油鹽: ["Amphora", "sand"],
  食材: ["Carrot", "mint"],
  零食: ["Candy", "coral"],
  飲料: ["CupSoda", "blue"],
  咖啡: ["Coffee", "clay"],
  小吃: ["Sandwich", "sand"],
  水果: ["Apple", "coral"],
  日常: ["NotebookPen", "lavender"],
  鞋服: ["Shirt", "blue"],
  數碼: ["MonitorSmartphone", "lavender"],
  包包: ["Handbag", "clay"],
  廚房用品: ["CookingPot", "sand"],
  電器: ["Refrigerator", "blue"],
  衛生巾: ["SanitaryPad", "coral"],
  首飾: ["Gem", "lavender"],
  床品: ["BedDouble", "mint"],
  衛浴: ["Bath", "blue"],
  公車地鐵: ["TramFront", "mint"],
  叫車: ["CarTaxiFront", "sand"],
  私家車: ["CarFront", "blue"],
  共享單車: ["Bike", "mint"],
  飛機: ["Plane", "lavender"],
  巴士: ["BusFront", "coral"],
  火車: ["TrainFront", "clay"],
  加油: ["Fuel", "sand"],
  房租: ["KeyRound", "sand"],
  物業水電: ["HousePlug", "blue"],
  維修: ["Wrench", "clay"],
  快遞: ["Package", "lavender"],
  理髮: ["Scissors", "coral"],
  網課: ["Laptop", "blue"],
  書籍: ["BookOpen", "mint"],
  培訓: ["GraduationCap", "lavender"],
  送禮: ["Gift", "coral"],
  發紅包: ["MailOpen", "coral"],
  孝心: ["HeartHandshake", "clay"],
  請客: ["UtensilsCrossed", "sand"],
  親密付: ["HandCoins", "mint"],
  休閒: ["Martini", "blue"],
  電影: ["Clapperboard", "lavender"],
  健身: ["Dumbbell", "mint"],
  約會: ["Heart", "coral"],
  遊戲: ["Gamepad2", "lavender"],
  演唱會: ["MicVocal", "clay"],
  洗面乳: ["Droplets", "blue"],
  化妝品: ["SprayCan", "coral"],
  面膜: ["ScanFace", "mint"],
  景點門票: ["Tickets", "sand"],
  酒店: ["Hotel", "blue"],
  團費: ["UsersRound", "lavender"],
  伴手禮: ["ShoppingBag", "clay"],
  藥品: ["Pill", "coral"],
  治療: ["Stethoscope", "mint"],
  就診: ["Hospital", "blue"],
  住院: ["Bed", "lavender"],
  保健: ["ShieldPlus", "mint"],
  影片會員: ["TvMinimalPlay", "lavender"],
  書籍會員: ["BookHeart", "mint"],
  購物會員: ["ShoppingBasket", "coral"],
  社交會員: ["MessagesSquare", "sand"],
  話費: ["Smartphone", "blue"],
  寬頻: ["Router", "clay"],
  尿不濕: ["Diaper", "mint"],
  玩具: ["Blocks", "lavender"],
  奶瓶: ["BabyBottle", "blue"],
  奶粉: ["FormulaTin", "sand"],
  服裝: ["Shirt", "coral"],
  醫療: ["HeartPulse", "coral"],
  工具: ["Hammer", "clay"],
  護膚霜: ["CreamJar", "mint"],
  其他: ["Tag", "lavender"],
} as const;
export type SubcategoryIconKey = keyof typeof subcategoryIcons;
export function isSubcategoryIconKey(
  value: unknown,
): value is SubcategoryIconKey {
  return typeof value === "string" && Object.hasOwn(subcategoryIcons, value);
}
export function inferSubcategoryIcon(name: string): SubcategoryIconKey {
  if (isSubcategoryIconKey(name)) return name;
  const match = Object.keys(subcategoryIcons).find((key) => name.includes(key));
  return (match as SubcategoryIconKey | undefined) || "其他";
}
export function subcategoryIconKey(
  category: { subIcons?: Record<string, SubcategoryIconKey> },
  name: string,
): SubcategoryIconKey {
  const saved = category.subIcons?.[name];
  return isSubcategoryIconKey(saved) ? saved : inferSubcategoryIcon(name);
}
// Add metadata lazily to existing catalogs; no entry or SQL schema migration.
export function hydrateSubcategoryIcons<
  T extends { subs: string[]; subIcons?: Record<string, SubcategoryIconKey> },
>(category: T): T {
  category.subIcons = Object.fromEntries(
    category.subs.map((name) => [name, subcategoryIconKey(category, name)]),
  );
  return category;
}
