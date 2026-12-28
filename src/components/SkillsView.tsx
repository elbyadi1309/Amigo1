import React, { useState } from "react";
import { CheckCircle2, ChevronDown, ChevronUp, Plus, Trash2, X } from "lucide-react";
import type {
  AppLang,
  I18nCopy,
  LearnedSkill,
  SkillEntry,
} from "../types";
import {
  consultGeminiForNewFeature,
  type FeatureConsultResult,
} from "../services/amigoAgent";

interface SkillsViewProps {
  skills: LearnedSkill[];
  entries: SkillEntry[];
  lang: AppLang;
  copy: I18nCopy;
  onConfirmBuildSkill: (
    originalRequest: string,
    understood: string,
    qaPairs: { question: string; answer: string }[]
  ) => Promise<boolean>;
  onDeleteSkill: (skillId: string) => void;
  onAddEntry: (skillId: string, values: Record<string, string>) => void;
  onDeleteEntry: (entryId: string) => void;
}

export function SkillsView({
  skills,
  entries,
  lang,
  copy,
  onConfirmBuildSkill,
  onDeleteSkill,
  onAddEntry,
  onDeleteEntry,
}: SkillsViewProps) {
  const [featureRequest, setFeatureRequest] = useState("");
  const [consulting, setConsulting] = useState(false);
  const [building, setBuilding] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [consultResult, setConsultResult] = useState<FeatureConsultResult | null>(null);
  const [answers, setAnswers] = useState<Record<number, string>>({});

  const [activeSkillId, setActiveSkillId] = useState<string | null>(null);
  const [draftValues, setDraftValues] = useState<Record<string, string>>({});

  const handleConsult = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = featureRequest.trim();
    if (!clean || consulting) return;

    setErrorMsg("");
    setConsulting(true);
    setConsultResult(null);
    setAnswers({});

    try {
      const result = await consultGeminiForNewFeature(clean, skills, lang);
      setConsultResult(result);
    } catch (err: unknown) {
      const message =
        err instanceof Error
          ? err.message
          : lang === "fr"
            ? "Erreur lors de l'analyse."
            : "حدث خطأ أثناء التحليل.";
      setErrorMsg(message);
    } finally {
      setConsulting(false);
    }
  };

  const handleConfirmBuild = async () => {
    if (!consultResult || building) return;
    setBuilding(true);
    setErrorMsg("");

    const qaPairs = consultResult.questionsToUser.map((q, idx) => ({
      question: q,
      answer: (answers[idx] ?? "").trim(),
    }));

    const ok = await onConfirmBuildSkill(
      featureRequest.trim(),
      consultResult.understood,
      qaPairs
    );

    setBuilding(false);
    if (ok) {
      setFeatureRequest("");
      setConsultResult(null);
      setAnswers({});
    } else {
      setErrorMsg(
        lang === "fr"
          ? "La compétence n'a pas pu être enregistrée. Réessayez."
          : "تعذّر بناء المهارة الآن. يرجى المحاولة مجدداً."
      );
    }
  };

  const toggleSkillRunner = (skill: LearnedSkill) => {
    if (activeSkillId === skill.id) {
      setActiveSkillId(null);
      setDraftValues({});
    } else {
      setActiveSkillId(skill.id);
      const initial: Record<string, string> = {};
      for (const f of skill.requiredFields) initial[f] = "";
      setDraftValues(initial);
    }
  };

  const handleEntrySubmit = (e: React.FormEvent, skill: LearnedSkill) => {
    e.preventDefault();
    const hasValue = Object.values(draftValues).some((v) => v.trim().length > 0);
    if (!hasValue) return;
    onAddEntry(skill.id, draftValues);
    const cleared: Record<string, string> = {};
    for (const f of skill.requiredFields) cleared[f] = "";
    setDraftValues(cleared);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-100">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 lg:px-8 py-4 bg-white border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <div className="flex items-baseline gap-2.5">
            <h2 className="text-lg lg:text-xl font-semibold text-slate-900">
              {copy.skillsTitle}
            </h2>
            <span className="text-sm font-mono tabular-nums text-slate-500">
              {skills.length}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-0.5">{copy.skillsSubtitle}</p>
        </div>
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-5 lg:px-8 py-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* New Feature Consultant */}
          <section className="bg-white border border-slate-200 rounded-xl p-5 lg:p-6 shadow-xs space-y-4">
            <h3 className="text-base font-semibold text-slate-900">
              {copy.consultTitle}
            </h3>
            <form onSubmit={handleConsult} className="space-y-3">
              <textarea
                rows={3}
                value={featureRequest}
                onChange={(e) => setFeatureRequest(e.target.value)}
                placeholder={copy.consultPlaceholder}
                className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-4 py-3 focus:outline-none focus:border-blue-600 focus:bg-white resize-y"
              />
              <div className="flex items-center justify-end gap-3">
                {consultResult && (
                  <button
                    type="button"
                    onClick={() => {
                      setConsultResult(null);
                      setAnswers({});
                    }}
                    className="px-4 py-2 text-sm text-slate-600 hover:text-slate-900 rounded-lg transition-colors min-h-[42px]"
                  >
                    {copy.cancel}
                  </button>
                )}
                <button
                  type="submit"
                  disabled={consulting || building || !featureRequest.trim()}
                  className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-5 py-2 rounded-lg transition-colors disabled:opacity-40 whitespace-nowrap min-h-[42px]"
                >
                  {consulting ? (
                    <>
                      <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                      <span>{copy.consulting}</span>
                    </>
                  ) : (
                    <span>{copy.consultBtn}</span>
                  )}
                </button>
              </div>
            </form>

            {errorMsg && (
              <p className="text-sm text-red-700 bg-red-50 border border-red-200 rounded-lg px-4 py-3">
                {errorMsg}
              </p>
            )}

            {consultResult && (
              <div className="animate-fade-up pt-4 border-t border-slate-200 space-y-5">
                <div className="space-y-1.5">
                  <span className="text-xs font-medium text-blue-700 block">
                    {copy.understoodLabel}
                  </span>
                  <p className="text-sm text-slate-800 leading-relaxed">
                    {consultResult.understood}
                  </p>
                </div>

                {consultResult.questionsToUser.length > 0 && (
                  <div className="space-y-3">
                    <span className="text-xs font-medium text-slate-600 block">
                      {copy.questionsLabel}
                    </span>
                    {consultResult.questionsToUser.map((question, idx) => (
                      <div key={idx} className="space-y-1.5">
                        <label
                          htmlFor={`skill-q-${idx}`}
                          className="block text-sm text-slate-800"
                        >
                          <span className="font-mono tabular-nums text-slate-400 me-2">
                            {idx + 1}.
                          </span>
                          {question}
                        </label>
                        <input
                          id={`skill-q-${idx}`}
                          type="text"
                          value={answers[idx] ?? ""}
                          onChange={(e) =>
                            setAnswers((prev) => ({
                              ...prev,
                              [idx]: e.target.value,
                            }))
                          }
                          placeholder={copy.answerPlaceholder}
                          className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600 focus:bg-white"
                        />
                      </div>
                    ))}
                  </div>
                )}

                <div className="flex items-center justify-end pt-1">
                  <button
                    type="button"
                    disabled={building}
                    onClick={handleConfirmBuild}
                    className="inline-flex items-center gap-2 bg-blue-700 hover:bg-blue-800 text-white text-sm font-medium px-5 py-2.5 rounded-lg transition-colors disabled:opacity-50 min-h-[44px]"
                  >
                    {building ? (
                      <>
                        <span className="inline-block w-3.5 h-3.5 rounded-full border-2 border-white/40 border-t-white animate-spin" />
                        <span>{copy.buildingSkill}</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{copy.confirmBuildBtn}</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}
          </section>

          {/* Learned Skills List */}
          {skills.length === 0 ? (
            <div className="border border-slate-200 rounded-xl bg-white px-6 py-12 text-center shadow-xs space-y-2">
              <h3 className="text-base font-medium text-slate-900">
                {copy.skillsEmptyTitle}
              </h3>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {copy.skillsEmptyDesc}
              </p>
            </div>
          ) : (
            <div className="space-y-4">
              {skills.map((skill) => {
                const isExpanded = activeSkillId === skill.id;
                const skillEntries = entries.filter((e) => e.skillId === skill.id);
                return (
                  <article
                    key={skill.id}
                    className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs"
                  >
                    <div className="p-5 space-y-4">
                      <div className="flex items-start justify-between gap-4">
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <h3 className="text-base font-semibold text-slate-900">
                              {skill.skillName}
                            </h3>
                            <span className="text-xs text-slate-300" aria-hidden="true">
                              ·
                            </span>
                            <span className="text-xs font-mono tabular-nums text-slate-400">
                              {skill.createdAt}
                            </span>
                          </div>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            {skill.understoodSummary}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleSkillRunner(skill)}
                            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors min-h-[38px] whitespace-nowrap ${
                              isExpanded
                                ? "bg-blue-700 text-white"
                                : "bg-slate-100 text-slate-800 hover:bg-slate-200"
                            }`}
                          >
                            {isExpanded ? (
                              <>
                                <ChevronUp className="w-3.5 h-3.5" />
                                <span>{copy.closeForm}</span>
                              </>
                            ) : (
                              <>
                                <ChevronDown className="w-3.5 h-3.5" />
                                <span>
                                  {copy.useSkill}
                                  {skillEntries.length > 0 ? ` (${skillEntries.length})` : ""}
                                </span>
                              </>
                            )}
                          </button>

                          <button
                            type="button"
                            onClick={() => onDeleteSkill(skill.id)}
                            aria-label={`${copy.delete} ${skill.skillName}`}
                            className="p-2 text-slate-500 hover:text-red-700 hover:bg-red-50 rounded-lg transition-colors min-h-[38px] min-w-[38px] flex items-center justify-center"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      {/* Rules & Fields */}
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-100 text-sm">
                        {skill.rules.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-500 block">
                              {copy.rulesLabel}
                            </span>
                            <ul className="space-y-1 text-slate-700">
                              {skill.rules.map((rule, i) => (
                                <li key={i} className="leading-snug">
                                  <span className="font-mono tabular-nums text-slate-400 me-2">
                                    {i + 1}.
                                  </span>
                                  {rule}
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}

                        {skill.requiredFields.length > 0 && (
                          <div className="space-y-1.5">
                            <span className="text-xs font-medium text-slate-500 block">
                              {copy.fieldsLabel}
                            </span>
                            <p className="text-slate-700 leading-relaxed">
                              {skill.requiredFields.join(" · ")}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Interactive Skill Runner Form + Saved Entries */}
                    {isExpanded && (
                      <div className="bg-slate-50 border-t border-slate-200 p-5 space-y-5">
                        <form
                          onSubmit={(e) => handleEntrySubmit(e, skill)}
                          className="space-y-3"
                        >
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {(skill.requiredFields.length > 0
                              ? skill.requiredFields
                              : [lang === "fr" ? "Détail" : "التفاصيل"]
                            ).map((field) => (
                              <div key={field} className="space-y-1">
                                <label className="text-xs text-slate-600 block">
                                  {field}
                                </label>
                                <input
                                  type="text"
                                  value={draftValues[field] ?? ""}
                                  onChange={(e) =>
                                    setDraftValues((prev) => ({
                                      ...prev,
                                      [field]: e.target.value,
                                    }))
                                  }
                                  placeholder={field}
                                  className="w-full bg-white text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-3 py-2 focus:outline-none focus:border-blue-600"
                                />
                              </div>
                            ))}
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="submit"
                              className="inline-flex items-center gap-1.5 bg-blue-700 hover:bg-blue-800 text-white text-xs font-medium px-4 py-2 rounded-lg transition-colors min-h-[38px]"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>{copy.saveEntry}</span>
                            </button>
                          </div>
                        </form>

                        <div className="space-y-2 pt-3 border-t border-slate-200">
                          <div className="flex items-center justify-between text-xs text-slate-500">
                            <span>{copy.entriesLabel}</span>
                            <span className="font-mono tabular-nums">
                              {skillEntries.length}
                            </span>
                          </div>
                          {skillEntries.length === 0 ? (
                            <p className="text-xs text-slate-500 py-2">
                              {copy.noEntries}
                            </p>
                          ) : (
                            <div className="divide-y divide-slate-200">
                              {skillEntries.map((entry) => (
                                <div
                                  key={entry.id}
                                  className="py-2.5 flex items-start justify-between gap-3 text-sm"
                                >
                                  <div className="min-w-0 space-y-0.5">
                                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-slate-800">
                                      {Object.entries(entry.values)
                                        .filter(([, v]) => v.trim())
                                        .map(([k, v]) => (
                                          <span key={k}>
                                            <span className="text-slate-500">{k}:</span>{" "}
                                            {v}
                                          </span>
                                        ))}
                                    </div>
                                    <span className="text-[11px] font-mono tabular-nums text-slate-400 block">
                                      {entry.createdAt}
                                    </span>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteEntry(entry.id)}
                                    aria-label={copy.delete}
                                    className="text-slate-400 hover:text-red-700 p-1.5 rounded-lg shrink-0 min-h-[32px] min-w-[32px] flex items-center justify-center"
                                  >
                                    <X className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
