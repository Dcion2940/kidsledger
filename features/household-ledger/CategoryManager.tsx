import React, { useState, useEffect, useRef } from "react";
import {
  ChevronLeft,
  Plus,
  MoreHorizontal,
  ChevronDown,
  Archive,
  RotateCcw,
} from "lucide-react";
import {
  CategoryCatalog,
  CategoryOperation,
  LedgerCategory,
  LedgerKind,
  isIncomeCategory,
} from "./types";
import { categoryIcon } from "./categoryIcons";
type Editor = {
  action: "add" | "rename" | "addSub" | "renameSub";
  id?: string;
  sub?: string;
  name: string;
};
export default function CategoryManager({
  catalog,
  onClose,
  onSave,
  onReload,
}: {
  catalog: CategoryCatalog;
  onClose: () => void;
  onSave: (operation: CategoryOperation) => Promise<void>;
  onReload: () => Promise<void>;
}) {
  const [kind, setKind] = useState<LedgerKind>("EXPENSE"),
    [collapsed, setCollapsed] = useState<string[]>([]),
    [showArchived, setShowArchived] = useState(false),
    [editor, setEditor] = useState<Editor | null>(null),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [confirm, setConfirm] = useState(false);
  const editorRef = useRef<HTMLElement>(null);
  useEffect(() => {
    if (!editor) return;
    const previous = document.activeElement as HTMLElement;
    editorRef.current?.querySelector<HTMLInputElement>("input")?.focus();
    return () => {
      if (previous?.isConnected) previous.focus();
    };
  }, [editor?.action, editor?.id, editor?.sub]);
  async function apply(operation: CategoryOperation) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await onSave(operation);
      setEditor(null);
      setConfirm(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const closeEditor = () => {
    if (!busy) {
      setEditor(null);
      setConfirm(false);
      setError("");
    }
  };
  return (
    <section className="hl-manager" aria-label="類別管理">
      <header className="hl-form-head" inert={!!editor}>
        <button
          className="hl-back"
          aria-label="返回帳本"
          onClick={onClose}
          disabled={busy}
        >
          <ChevronLeft />
        </button>
        <h3>類別管理</h3>
      </header>
      <div className="hl-manager-toolbar" inert={!!editor}>
        <div className="hl-chip-row">
          {(["EXPENSE", "INCOME"] as const).map((k) => (
            <button
              key={k}
              disabled={busy}
              className="hl-chip"
              aria-pressed={kind === k}
              onClick={() => {
                setKind(k);
                closeEditor();
              }}
            >
              {k === "EXPENSE" ? "支出分類" : "收入分類"}
            </button>
          ))}
        </div>
        <label className="hl-manager-toggle">
          <input
            type="checkbox"
            checked={showArchived}
            onChange={(e) => setShowArchived(e.target.checked)}
          />
          顯示停用
        </label>
      </div>
      {error && (
        <div className="hl-runtime-error" role="alert" inert={!!editor}>
          {error}
          <button
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              try {
                await onReload();
                setError("");
                setEditor(null);
                setConfirm(false);
              } catch (e) {
                setError((e as Error).message);
              } finally {
                setBusy(false);
              }
            }}
          >
            重新讀取類別
          </button>
        </div>
      )}
      <div className="hl-manager-list" inert={!!editor}>
        {catalog.categories
          .filter(
            (c) =>
              isIncomeCategory(c.id, catalog.categories) ===
                (kind === "INCOME") &&
              (showArchived || !c.archived),
          )
          .map((category) => {
            const Icon = categoryIcon(category.id),
              closed = collapsed.includes(category.id);
            return (
              <section className="hl-category-section" key={category.id}>
                <div className="hl-between">
                  <button
                    className="hl-manager-major"
                    onClick={() =>
                      setCollapsed((old) =>
                        closed
                          ? old.filter((id) => id !== category.id)
                          : [...old, category.id],
                      )
                    }
                    aria-expanded={!closed}
                  >
                    <ChevronDown
                      size={14}
                      style={{
                        transform: closed ? "rotate(-90deg)" : undefined,
                      }}
                    />
                    <span className="hl-icon">
                      <Icon />
                    </span>
                    <span>
                      {category.name}
                      {category.archived ? "（已停用）" : ""}
                    </span>
                  </button>
                  <button
                    className="hl-back"
                    disabled={busy}
                    aria-label={"管理大類 " + category.name}
                    onClick={() => {
                      setEditor({
                        action: "rename",
                        id: category.id,
                        name: category.name,
                      });
                      setConfirm(false);
                      setError("");
                    }}
                  >
                    <MoreHorizontal />
                  </button>
                </div>
                {!closed && (
                  <>
                    <p className="hl-manager-hint">
                      點小類可改名或停用；停用會保留既有帳目。
                    </p>
                    <div className="hl-manager-subgrid">
                      {category.subs
                        .filter(
                          (s) =>
                            showArchived || !category.archivedSubs?.includes(s),
                        )
                        .map((sub) => (
                          <button
                            key={sub}
                            disabled={busy}
                            aria-label={
                              "管理小類 " + category.name + " · " + sub
                            }
                            onClick={() => {
                              setEditor({
                                action: "renameSub",
                                id: category.id,
                                sub,
                                name: sub,
                              });
                              setConfirm(false);
                              setError("");
                            }}
                          >
                            <span className="hl-icon">
                              <Icon />
                            </span>
                            <span>
                              {sub}
                              {category.archivedSubs?.includes(sub)
                                ? "（停用）"
                                : ""}
                            </span>
                          </button>
                        ))}
                      {!category.archived && (
                        <button
                          disabled={busy}
                          onClick={() => {
                            setEditor({
                              action: "addSub",
                              id: category.id,
                              name: "",
                            });
                            setError("");
                          }}
                          aria-label={"新增 " + category.name + " 小類"}
                        >
                          <span className="hl-icon">
                            <Plus />
                          </span>
                          <span>新增小類</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </section>
            );
          })}
      </div>
      <footer className="hl-manager-footer" inert={!!editor}>
        <button
          className="hl-primary"
          disabled={busy}
          onClick={() => {
            setEditor({ action: "add", name: "" });
            setConfirm(false);
            setError("");
          }}
        >
          ＋ 新增{kind === "EXPENSE" ? "支出" : "收入"}類別
        </button>
      </footer>
      {editor && (
        <div className="hl-manager-editor-layer">
          <section
            ref={editorRef}
            className="hl-manager-editor"
            role="dialog"
            aria-modal="true"
            aria-label="編輯類別"
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.preventDefault();
                closeEditor();
              }
              if (e.key === "Tab") {
                const controls = Array.from(
                    editorRef.current?.querySelectorAll<HTMLElement>(
                      "input:not(:disabled),button:not(:disabled)",
                    ) || [],
                  ),
                  first = controls[0],
                  last = controls.at(-1);
                if (!controls.length) {
                  e.preventDefault();
                  return;
                }
                if (e.shiftKey && document.activeElement === first) {
                  e.preventDefault();
                  last?.focus();
                } else if (!e.shiftKey && document.activeElement === last) {
                  e.preventDefault();
                  first?.focus();
                }
              }
            }}
          >
            <h3>
              {editor.action === "add"
                ? "新增類別"
                : editor.action === "addSub"
                  ? "新增小類"
                  : "編輯類別"}
            </h3>
            <label>
              名稱
              <input
                autoFocus
                maxLength={30}
                value={editor.name}
                disabled={busy}
                onChange={(e) => setEditor({ ...editor, name: e.target.value })}
              />
            </label>
            {error && (
              <p className="hl-error" role="alert">
                {error}
              </p>
            )}
            <div className="hl-two">
              <button
                className="hl-ghost"
                disabled={busy}
                onClick={closeEditor}
              >
                取消
              </button>
              <button
                className="hl-primary"
                disabled={busy || !editor.name.trim()}
                onClick={() => apply({ ...editor, kind })}
              >
                {busy ? "保存中…" : "儲存名稱"}
              </button>
            </div>
            {["rename", "renameSub"].includes(editor.action) &&
              (() => {
                const c = catalog.categories.find(
                    (c) => c.id === editor.id,
                  ) as LedgerCategory,
                  archived =
                    editor.action === "rename"
                      ? c.archived
                      : c.archivedSubs?.includes(editor.sub!);
                return (
                  <>
                    <p className="hl-receipt-info">
                      改名會同步帳目分類名稱，不改金額與匯率。停用後仍保留歷史紀錄。
                    </p>
                    <button
                      className="hl-ghost hl-expense"
                      disabled={busy}
                      onClick={() => {
                        if (archived)
                          void apply({
                            action:
                              editor.action === "rename"
                                ? "restore"
                                : "restoreSub",
                            id: editor.id,
                            sub: editor.sub,
                          });
                        else if (!confirm) setConfirm(true);
                        else
                          void apply({
                            action:
                              editor.action === "rename"
                                ? "archive"
                                : "archiveSub",
                            id: editor.id,
                            sub: editor.sub,
                          });
                      }}
                    >
                      {archived ? (
                        <RotateCcw size={16} />
                      ) : (
                        <Archive size={16} />
                      )}{" "}
                      {archived
                        ? "恢復使用"
                        : confirm
                          ? "確認停用"
                          : "停用類別"}
                    </button>
                  </>
                );
              })()}
          </section>
        </div>
      )}
    </section>
  );
}
