import React, { useMemo, useState } from "react";
import {
  CheckCircle2,
  CirclePause,
  MessageSquarePlus,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { AgreementRule, I18nCopy } from "../types";

interface AgreementRulesViewProps {
  rules: AgreementRule[];
  copy: I18nCopy;
  onAddRule: (title: string, rule: string) => void;
  onUpdateRule: (id: string, title: string, rule: string) => void;
  onToggleRule: (id: string) => void;
  onDeleteRule: (id: string) => void;
  onAskInChat: () => void;
}

export function AgreementRulesView({
  rules,
  copy,
  onAddRule,
  onUpdateRule,
  onToggleRule,
  onDeleteRule,
  onAskInChat,
}: AgreementRulesViewProps) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rules;
    return rules.filter(
      (r) =>
        r.title.toLowerCase().includes(q) || r.rule.toLowerCase().includes(q)
    );
  }, [rules, search]);

  const activeCount = useMemo(
    () => rules.filter((r) => r.enabled).length,
    [rules]
  );

  const resetForm = () => {
    setTitle("");
    setBody("");
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) return;
    const cleanTitle = title.trim() || copy.newRule;
    if (editingId) {
      onUpdateRule(editingId, cleanTitle, body.trim());
    } else {
      onAddRule(cleanTitle, body.trim());
    }
    resetForm();
  };

  const handleEdit = (rule: AgreementRule) => {
    setEditingId(rule.id);
    setTitle(rule.title);
    setBody(rule.rule);
    setShowForm(true);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-100">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 lg:px-8 py-4 bg-white border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <h2 className="text-lg lg:text-xl font-semibold text-slate-900 truncate">
            {copy.rulesTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">{copy.rulesSubtitle}</p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="hidden sm:inline text-xs text-slate-500 font-mono tabular-nums px-2">
            {activeCount}/{rules.length}
          </span>
          <button
            type="button"
            onClick={() => {
              setEditingId(null);
              setTitle("");
              setBody("");
              setShowForm((v) => !v);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors min-h-[40px] whitespace-nowrap"
          >
            <Plus className="w-4 h-4" />
            <span>{copy.newRule}</span>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 lg:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Search */}
          {rules.length > 0 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchRulesPlaceholder}
                className="w-full bg-white text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-300 ps-10 pe-4 py-2.5 focus:outline-none focus:border-blue-600 transition-colors min-h-[42px]"
              />
            </div>
          )}

          {/* Create / Edit Form */}
          {showForm && (
            <form
              onSubmit={handleSubmit}
              className="p-4 sm:p-5 rounded-xl bg-white border border-blue-300 shadow-xs space-y-3 animate-fade-up"
            >
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={copy.ruleTitlePlaceholder}
                className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600 focus:bg-white"
              />
              <textarea
                rows={3}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder={copy.ruleBodyPlaceholder}
                className="w-full resize-none bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600 focus:bg-white"
              />
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={resetForm}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 hover:text-slate-900 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg min-h-[38px]"
                >
                  {copy.cancel}
                </button>
                <button
                  type="submit"
                  disabled={!body.trim()}
                  className="px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white rounded-lg min-h-[38px]"
                >
                  {copy.save}
                </button>
              </div>
            </form>
          )}

          {/* List or Empty */}
          {rules.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <p className="text-base font-semibold text-slate-900">
                {copy.rulesEmptyTitle}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {copy.rulesEmptyDesc}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg min-h-[40px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{copy.newRule}</span>
                </button>
                <button
                  type="button"
                  onClick={onAskInChat}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 border border-slate-200 rounded-lg min-h-[40px]"
                >
                  <MessageSquarePlus className="w-4 h-4 text-blue-700" />
                  <span>{copy.askInChat}</span>
                </button>
              </div>
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-sm text-slate-500 text-center py-8">
              {copy.noSearchResults}
            </p>
          ) : (
            <div className="space-y-3">
              {filtered.map((item) => (
                <article
                  key={item.id}
                  className={`p-4 sm:p-5 rounded-xl border transition-colors shadow-xs space-y-3 ${
                    item.enabled
                      ? "bg-white border-slate-200"
                      : "bg-slate-50 border-slate-200 opacity-75"
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1">
                      <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line">
                        {item.rule}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onToggleRule(item.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors min-h-[34px] ${
                        item.enabled
                          ? "bg-blue-50 border-blue-200 text-blue-700 hover:bg-blue-100"
                          : "bg-slate-100 border-slate-200 text-slate-600 hover:text-slate-900"
                      }`}
                    >
                      {item.enabled ? (
                        <CheckCircle2 className="w-3.5 h-3.5" />
                      ) : (
                        <CirclePause className="w-3.5 h-3.5" />
                      )}
                      <span>{item.enabled ? copy.ruleActive : copy.rulePaused}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono tabular-nums text-slate-400 me-1">
                        {item.date}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEdit(item)}
                        aria-label={copy.edit}
                        title={copy.edit}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteRule(item.id)}
                        aria-label={copy.delete}
                        title={copy.delete}
                        className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
