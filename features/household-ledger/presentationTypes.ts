import type { ReactNode } from "react";
import type { TreeCell } from "./domain";
import type { EntryInput, FxQuote, LedgerCategory, LedgerEntry, LedgerKind } from "./types";

export type LedgerEntryDraft = EntryInput & {
  id?: string;
  version?: number;
  operationKey: string;
  expression: string;
};

export interface LedgerEntryFormProps {
  header: ReactNode;
  draft: LedgerEntryDraft;
  categories: readonly LedgerCategory[];
  categoryName: (id: string) => string;
  isIncomeCategory: (id: string) => boolean;
  quote: FxQuote | null;
  busy: boolean;
  quoteBusy: boolean;
  converted: string;
  entryError: string;
  onTypeChange: (kind: LedgerKind) => void;
  onCategorySelect: (id: string) => void;
  onOpenSubcategory: () => void;
  onManageCategories: () => void;
  onCapture: (mode: "image" | "voice") => void;
  onDateChange: (value: string) => void;
  onMemoChange: (value: string) => void;
  onCurrencyChange: (value: string) => void;
  onOriginalAmountChange: (value: string) => void;
  onQuote: () => Promise<void>;
  onKey: (key: string) => void;
  onSave: () => Promise<void>;
}

export interface LedgerBillsViewProps {
  filters: ReactNode;
  filterError: string;
  entries: LedgerEntry[];
  start: string;
  end: string;
  rowsContent: ReactNode;
  onAdd: () => void;
}

export interface LedgerReportsViewProps {
  filters: ReactNode;
  filterError: string;
  summary: ReactNode;
  reportType: string;
  level: "major" | "minor";
  chart: "ring" | "area";
  groups: { key: string; value: number; count: number; label: string }[];
  reportTotal: number;
  catalog: LedgerCategory[];
  areaCells: TreeCell[];
  onReportTypeChange: (kind: LedgerKind) => void;
  onToggleLevel: () => void;
  onChartChange: (next: "ring" | "area") => void;
  onCenterToggleLevel: () => void;
  onSelectGroup: (key: string) => void;
}
