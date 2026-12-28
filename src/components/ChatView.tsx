import React, { useEffect, useRef } from "react";
import { ArrowUpRight, CheckCircle2, ExternalLink, RotateCcw, Send } from "lucide-react";
import type { ChatMessage, ExecutedAction, I18nCopy } from "../types";

interface ChatViewProps {
  messages: ChatMessage[];
  input: string;
  loading: boolean;
  copy: I18nCopy;
  onInputChange: (val: string) => void;
  onSend: (overrideText?: string) => void;
  onClearChat: () => void;
  onOpenAction: (action: ExecutedAction) => void;
}

export function ChatView({
  messages,
  input,
  loading,
  copy,
  onInputChange,
  onSend,
  onClearChat,
  onOpenAction,
}: ChatViewProps) {
  const endRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, loading]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      onSend();
    }
  };

  const hasUserMessages = messages.some((m) => m.sender === "user");

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-100">
      {/* Header */}
      <div className="flex items-center justify-between gap-4 px-5 lg:px-8 py-4 bg-white border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <h2 className="text-lg lg:text-xl font-semibold text-slate-900 truncate">
            {copy.chatTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5 truncate">{copy.chatSubtitle}</p>
        </div>
        {hasUserMessages && (
          <button
            type="button"
            onClick={onClearChat}
            className="inline-flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors whitespace-nowrap shrink-0 min-h-[40px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>{copy.clearChat}</span>
          </button>
        )}
      </div>

      {/* Message Stream */}
      <div className="flex-1 overflow-y-auto px-5 lg:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-6">
          {messages.map((m) => {
            const isUser = m.sender === "user";
            return (
              <div
                key={m.id}
                className={`animate-fade-up flex flex-col ${
                  isUser ? "items-end" : "items-start"
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5 px-1">
                  <span className="font-medium text-slate-700">
                    {isUser ? copy.you : copy.assistant}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">{m.timestamp}</span>
                </div>

                <div
                  className={`max-w-[90%] sm:max-w-[80%] rounded-xl px-4 py-3 text-[15px] leading-relaxed whitespace-pre-line shadow-xs ${
                    isUser
                      ? "bg-blue-700 text-white"
                      : m.isError
                        ? "bg-red-50 text-red-700 border border-red-200"
                        : "bg-white text-slate-800 border border-slate-200"
                  }`}
                >
                  {m.text}
                </div>

                {m.actions && m.actions.length > 0 && (
                  <div className="mt-2.5 w-full max-w-[90%] sm:max-w-[80%] divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
                    {m.actions.map((action, idx) => {
                      const label =
                        action.type === "addAgreementRule"
                          ? copy.actionRuleCreated
                          : action.type === "saveCommand"
                            ? copy.actionCommandSaved
                            : copy.actionSkillLearned;
                      const detail =
                        action.type === "addAgreementRule"
                          ? action.title
                          : action.type === "saveCommand"
                            ? action.name
                            : action.skillName;

                      return (
                        <div
                          key={`${m.id}-act-${idx}`}
                          className="px-4 py-2.5 text-sm space-y-1.5"
                        >
                          <div className="flex items-center justify-between gap-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
                              <div className="min-w-0 truncate">
                                <span className="text-slate-500">{label}</span>
                                <span className="mx-1.5 text-slate-300" aria-hidden="true">
                                  ·
                                </span>
                                <span className="font-medium text-slate-900">
                                  {detail}
                                </span>
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onOpenAction(action)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-800 transition-colors whitespace-nowrap shrink-0 min-h-[36px] px-1.5"
                            >
                              <span>{copy.openItem}</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          {action.type === "learnAndBuildSkill" && (
                            <div className="ps-6 space-y-1 text-xs text-slate-600">
                              {action.rules && action.rules.length > 0 && (
                                <p className="leading-relaxed">
                                  <span className="text-slate-800 font-medium">{copy.rulesLabel}:</span>{" "}
                                  {action.rules.join(" · ")}
                                </p>
                              )}
                              {action.requiredFields && action.requiredFields.length > 0 && (
                                <p className="leading-relaxed">
                                  <span className="text-slate-800 font-medium">{copy.fieldsLabel}:</span>{" "}
                                  {action.requiredFields.join(" · ")}
                                </p>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {!isUser && m.sources && m.sources.length > 0 && (
                  <div className="mt-2 max-w-[90%] sm:max-w-[80%] flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 px-1">
                    <span className="font-medium text-slate-700">
                      {copy.sourcesLabel}:
                    </span>
                    {m.sources.map((src, sIdx) => (
                      <a
                        key={`${m.id}-src-${sIdx}`}
                        href={src.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 transition-colors underline-offset-2 hover:underline"
                      >
                        <span className="truncate max-w-[200px]">
                          {src.title || src.url}
                        </span>
                        <ExternalLink className="w-3 h-3 shrink-0" />
                      </a>
                    ))}
                  </div>
                )}

                {!isUser &&
                  !loading &&
                  !m.isError &&
                  m.id === messages[messages.length - 1]?.id &&
                  /هل فهمت|المرحلة الموالية|ai-je bien compris|étape suivante/i.test(
                    m.text
                  ) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          onSend(
                            /ai-je bien compris|étape suivante/i.test(m.text) &&
                              !/[\u0600-\u06FF]/.test(m.text)
                              ? "Oui, exact, passe à l'étape suivante."
                              : "نعم، صحيح، مر للمرحلة الموالية."
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors min-h-[38px]"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>
                          {/ai-je bien compris|étape suivante/i.test(m.text) &&
                          !/[\u0600-\u06FF]/.test(m.text)
                            ? "Oui, passer à l'étape suivante"
                            : "نعم، مر للمرحلة الموالية"}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => textareaRef.current?.focus()}
                        className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors min-h-[38px]"
                      >
                        {/ai-je bien compris|étape suivante/i.test(m.text) &&
                        !/[\u0600-\u06FF]/.test(m.text)
                          ? "Préciser"
                          : "تعديل أو توضيح"}
                      </button>
                    </div>
                  )}
              </div>
            );
          })}

          {!hasUserMessages && (
            <div className="pt-2">
              <p className="text-xs font-medium text-slate-500 mb-3">
                {copy.quickPromptsLabel}
              </p>
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl bg-white overflow-hidden shadow-xs">
                {copy.quickPrompts.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    disabled={loading}
                    onClick={() => onSend(prompt)}
                    className="w-full text-start px-4 py-3.5 text-sm text-slate-700 hover:bg-blue-50/60 hover:text-blue-900 transition-colors flex items-center justify-between gap-4 min-h-[48px] disabled:opacity-50"
                  >
                    <span>{prompt}</span>
                    <ArrowUpRight className="w-4 h-4 text-blue-600 shrink-0" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {loading && (
            <div className="flex items-center gap-2.5 text-sm text-slate-600 px-1">
              <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-blue-200 border-t-blue-700 animate-spin" />
              <span>{copy.thinking}</span>
            </div>
          )}
          <div ref={endRef} />
        </div>
      </div>

      {/* Composer */}
      <div className="border-t border-slate-200 bg-white px-4 lg:px-8 py-4 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSend();
          }}
          className="max-w-3xl mx-auto flex items-end gap-3"
        >
          <textarea
            ref={textareaRef}
            rows={2}
            value={input}
            onChange={(e) => onInputChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder={copy.inputPlaceholder}
            className="flex-1 resize-none bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-xl border border-slate-300 px-4 py-3 focus:outline-none focus:border-blue-600 focus:bg-white transition-colors min-h-[46px] max-h-36"
          />
          <button
            type="submit"
            disabled={loading || !input.trim()}
            aria-label={copy.send}
            className="inline-flex items-center justify-center gap-2 bg-blue-700 hover:bg-blue-800 active:scale-[0.98] text-white text-sm font-medium px-5 rounded-xl min-h-[46px] min-w-[46px] transition-all disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            <span className="hidden sm:inline">{copy.send}</span>
          </button>
        </form>
      </div>
    </div>
  );
}
