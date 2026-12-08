import {
  Utensils,
  ShoppingBag,
  Car,
  House,
  Package,
  BookOpen,
  HeartHandshake,
  FerrisWheel,
  Sparkles,
  Plane,
  Cross,
  Smartphone,
  Baby,
  BriefcaseBusiness,
  Gift,
  Wallet,
  Tag,
} from "lucide-react";
import React from "react";
import {
  Soup,
  Amphora,
  Carrot,
  Candy,
  CupSoda,
  Coffee,
  Sandwich,
  Apple,
  NotebookPen,
  Shirt,
  MonitorSmartphone,
  Handbag,
  CookingPot,
  Refrigerator,
  Gem,
  BedDouble,
  Bath,
  TramFront,
  CarTaxiFront,
  CarFront,
  Bike,
  BusFront,
  TrainFront,
  Fuel,
  KeyRound,
  HousePlug,
  Wrench,
  Scissors,
  Laptop,
  GraduationCap,
  MailOpen,
  HandCoins,
  Martini,
  Clapperboard,
  Dumbbell,
  Heart,
  Gamepad2,
  MicVocal,
  Droplets,
  SprayCan,
  ScanFace,
  Tickets,
  Hotel,
  UsersRound,
  Pill,
  Stethoscope,
  Hospital,
  Bed,
  ShieldPlus,
  TvMinimalPlay,
  BookHeart,
  ShoppingBasket,
  MessagesSquare,
  Router,
  Blocks,
  HeartPulse,
  Hammer,
  UtensilsCrossed,
} from "lucide-react";
import { subcategoryIcons, subcategoryIconKey } from "./subcategoryIcons";
import type { LedgerCategory } from "./types";

const icons = {
  food: Utensils,
  shopping: ShoppingBag,
  transport: Car,
  housing: House,
  daily: Package,
  learning: BookOpen,
  social: HeartHandshake,
  fun: FerrisWheel,
  beauty: Sparkles,
  travel: Plane,
  health: Cross,
  subscription: Smartphone,
  baby: Baby,
  salary: BriefcaseBusiness,
  bonus: Gift,
  "other-income": Wallet,
};
const majorTones: Record<keyof typeof icons, string> = {
  food: "sand",
  shopping: "coral",
  transport: "blue",
  housing: "clay",
  daily: "lavender",
  learning: "mint",
  social: "coral",
  fun: "lavender",
  beauty: "coral",
  travel: "blue",
  health: "mint",
  subscription: "blue",
  baby: "sand",
  salary: "mint",
  bonus: "sand",
  "other-income": "lavender",
};
export function CategoryGlyph({ id }: { id: string }) {
  const key = id as keyof typeof icons;
  const Icon = Object.hasOwn(icons, id) ? icons[key] : Tag;
  const tone = Object.hasOwn(majorTones, id) ? majorTones[key] : "lavender";
  return (
    <span
      className={`hl-icon hl-soft-icon hl-major-icon hl-tone-${tone}`}
      data-icon={Object.hasOwn(icons, id) ? id : "custom"}
      aria-hidden="true"
    >
      <Icon strokeWidth={1.8} />
    </span>
  );
}

// All glyphs share native SVG geometry and the approved soft two-tone palette.
function DetailGlyph({ kind }: { kind: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {kind === "Diaper" && (
        <>
          <path d="M3 7h18l-2 9a7 7 0 0 1-14 0Z" />
          <path d="M3 7V4h5v5H4m17-2V4h-5v5h4M5 13c3 0 5 3 5 6m9-6c-3 0-5 3-5 6" />
        </>
      )}
      {kind === "SanitaryPad" && (
        <>
          <path d="M9 3h6l1 5 4 2v4l-4 2-1 5H9l-1-5-4-2v-4l4-2Z" />
          <path d="M10 7h4v10h-4Z" />
        </>
      )}
      {kind === "BabyBottle" && (
        <>
          <path d="M10 5V3a2 2 0 0 1 4 0v2m-6 0h8v4H8Z" />
          <path d="M8 9c-2 2-2 3-2 5v5a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-5c0-2 0-3-2-5ZM7 13h4m-4 4h4" />
        </>
      )}
      {kind === "FormulaTin" && (
        <>
          <ellipse cx="11" cy="5" rx="7" ry="2" />
          <path d="M4 5v14c0 3 14 3 14 0V5M5 10h12m-6 3-2 3a2.3 2.3 0 1 0 4 0Z" />
        </>
      )}
      {kind === "CreamJar" && (
        <>
          <path d="M6 8V5h12v3M5 8h14v3H5Zm1 3v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-8Z" />
          <path d="M12 13c-4 3-2 5 0 5s4-2 0-5Z" />
        </>
      )}
    </svg>
  );
}
const subGlyphs = {
  Soup,
  Amphora,
  Carrot,
  Candy,
  CupSoda,
  Coffee,
  Sandwich,
  Apple,
  NotebookPen,
  Shirt,
  MonitorSmartphone,
  Handbag,
  CookingPot,
  Refrigerator,
  Gem,
  BedDouble,
  Bath,
  TramFront,
  CarTaxiFront,
  CarFront,
  Bike,
  Plane,
  BusFront,
  TrainFront,
  Fuel,
  KeyRound,
  HousePlug,
  Wrench,
  Package,
  Scissors,
  Laptop,
  BookOpen,
  GraduationCap,
  Gift,
  MailOpen,
  HeartHandshake,
  UtensilsCrossed,
  HandCoins,
  Martini,
  Clapperboard,
  Dumbbell,
  Heart,
  Gamepad2,
  MicVocal,
  Droplets,
  SprayCan,
  ScanFace,
  Tickets,
  Hotel,
  UsersRound,
  ShoppingBag,
  Pill,
  Stethoscope,
  Hospital,
  Bed,
  ShieldPlus,
  TvMinimalPlay,
  BookHeart,
  ShoppingBasket,
  MessagesSquare,
  Smartphone,
  Router,
  Blocks,
  HeartPulse,
  Hammer,
  Tag,
};
export function SubcategoryGlyph({
  category,
  name,
}: {
  category: LedgerCategory;
  name: string;
}) {
  const key = subcategoryIconKey(category, name);
  const [shape, tone] = subcategoryIcons[key];
  const Icon = subGlyphs[shape as keyof typeof subGlyphs];
  return (
    <span
      className={`hl-icon hl-soft-icon hl-tone-${tone}`}
      data-icon={shape}
      aria-hidden="true"
    >
      {Icon ? <Icon strokeWidth={1.8} /> : <DetailGlyph kind={shape} />}
    </span>
  );
}
