import React, { useEffect, useRef } from "react";
import { X, Settings, Plus, Check } from "lucide-react";
import { LedgerCategory, activeSubs } from "./types";
import { CategoryGlyph, SubcategoryGlyph } from "./categoryIcons";
export default function SubcategorySheet({
  category,
  selected,
  onSelect,
  onClose,
  onManage,
}: {
  category: LedgerCategory;
  selected: string;
  onSelect: (name: string) => void;
  onClose: () => void;
  onManage?: () => void;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    ref.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <div className="hl-sheet-overlay">
      <button
        className="hl-sheet-backdrop"
        aria-label="關閉小類面板"
        onClick={onClose}
      />
      <section
        ref={ref}
        className="hl-bottom-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="hl-subcategory-title"
        onKeyDown={(event) => {
          if (event.key === "Escape") {
            event.preventDefault();
            onClose();
          }
          if (event.key === "Tab") {
            const buttons = Array.from(
              ref.current?.querySelectorAll<HTMLButtonElement>(
                "button:not(:disabled)",
              ) || [],
            );
            const first = buttons[0],
              last = buttons.at(-1);
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }
        }}
      >
        <div className="hl-sheet-handle" />
        <header className="hl-sheet-heading">
          <button className="hl-back" onClick={onClose} aria-label="關閉">
            <X size={20} />
          </button>
          <h3 id="hl-subcategory-title">{category.name}小類</h3>
          {onManage && (
            <button className="hl-ghost" onClick={onManage}>
              <Settings size={16} /> 管理
            </button>
          )}
        </header>
        <div className="hl-sheet-list">
          <button
            className="hl-sub-row"
            aria-pressed={selected === ""}
            onClick={() => onSelect("")}
          >
            <CategoryGlyph id={category.id} />
            <span>{category.name}（不選小類）</span>
            {selected === "" && <Check className="hl-push" size={18} />}
          </button>
          {activeSubs(category).map((name) => (
            <button
              key={name}
              className="hl-sub-row"
              aria-pressed={selected === name}
              onClick={() => onSelect(name)}
            >
              <SubcategoryGlyph category={category} name={name} />
              <span>
                {category.name} · {name}
              </span>
              {selected === name && <Check className="hl-push" size={18} />}
            </button>
          ))}
          {onManage && (
            <button className="hl-sub-row" onClick={onManage}>
              <span className="hl-icon">
                <Plus />
              </span>
              新增／管理小類
            </button>
          )}
        </div>
      </section>
    </div>
  );
}
