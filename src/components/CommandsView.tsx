import React, { useMemo, useState } from "react";
import {
  MessageSquarePlus,
  Pencil,
  Play,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import type { I18nCopy, SavedCommand } from "../types";

interface CommandsViewProps {
  commands: SavedCommand[];
  copy: I18nCopy;
  onAddCommand: (name: string, prompt: string, description?: string) => void;
  onUpdateCommand: (
    id: string,
    name: string,
    prompt: string,
    description: string
  ) => void;
  onDeleteCommand: (id: string) => void;
  onRunCommand: (prompt: string) => void;
  onAskInChat: () => void;
}

export function CommandsView({
  commands,
  copy,
  onAddCommand,
  onUpdateCommand,
  onDeleteCommand,
  onRunCommand,
  onAskInChat,
}: CommandsViewProps) {
  const [search, setSearch] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [prompt, setPrompt] = useState("");

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return commands;
    return commands.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q) ||
        c.prompt.toLowerCase().includes(q)
    );
  }, [commands, search]);

  const resetForm = () => {
    setName("");
    setDescription("");
    setPrompt("");
    setEditingId(null);
    setShowForm(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!prompt.trim()) return;
    const cleanName = name.trim() || copy.newCommand;
    if (editingId) {
      onUpdateCommand(editingId, cleanName, prompt.trim(), description.trim());
    } else {
      onAddCommand(cleanName, prompt.trim(), description.trim());
    }
    resetForm();
  };

  const handleEdit = (cmd: SavedCommand) => {
    setEditingId(cmd.id);
    setName(cmd.name);
    setDescription(cmd.description);
    setPrompt(cmd.prompt);
    setShowForm(true);
  };

  return (
    <div className="flex flex-col h-full min-h-0 bg-slate-100">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 px-5 lg:px-8 py-4 bg-white border-b border-slate-200 shrink-0">
        <div className="min-w-0">
          <h2 className="text-lg lg:text-xl font-semibold text-slate-900 truncate">
            {copy.commandsTitle}
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            {copy.commandsSubtitle}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setName("");
            setDescription("");
            setPrompt("");
            setShowForm((v) => !v);
          }}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors min-h-[40px] whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{copy.newCommand}</span>
        </button>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-y-auto px-5 lg:px-8 py-6">
        <div className="max-w-3xl mx-auto space-y-5">
          {/* Search */}
          {commands.length > 0 && (
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={copy.searchCommandsPlaceholder}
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
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={copy.commandNamePlaceholder}
                className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600 focus:bg-white"
              />
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder={copy.commandDescPlaceholder}
                className="w-full bg-slate-50 text-slate-900 placeholder:text-slate-400 text-sm rounded-lg border border-slate-300 px-3.5 py-2.5 focus:outline-none focus:border-blue-600 focus:bg-white"
              />
              <textarea
                rows={3}
                required
                value={prompt}
                onChange={(e) => setPrompt(e.target.value)}
                placeholder={copy.commandPromptPlaceholder}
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
                  disabled={!prompt.trim()}
                  className="px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 disabled:opacity-40 text-white rounded-lg min-h-[38px]"
                >
                  {copy.save}
                </button>
              </div>
            </form>
          )}

          {/* List or Empty */}
          {commands.length === 0 ? (
            <div className="py-12 px-6 text-center rounded-2xl bg-white border border-slate-200 shadow-xs space-y-3">
              <p className="text-base font-semibold text-slate-900">
                {copy.commandsEmptyTitle}
              </p>
              <p className="text-sm text-slate-500 max-w-md mx-auto">
                {copy.commandsEmptyDesc}
              </p>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowForm(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg min-h-[40px]"
                >
                  <Plus className="w-4 h-4" />
                  <span>{copy.newCommand}</span>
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
              {filtered.map((cmd) => (
                <article
                  key={cmd.id}
                  className="p-4 sm:p-5 rounded-xl bg-white border border-slate-200 shadow-xs space-y-3"
                >
                  <div className="space-y-1">
                    <h3 className="text-sm sm:text-base font-semibold text-slate-900">
                      {cmd.name}
                    </h3>
                    {cmd.description && (
                      <p className="text-xs text-slate-500">{cmd.description}</p>
                    )}
                    <p className="text-sm text-slate-700 leading-relaxed whitespace-pre-line pt-1">
                      {cmd.prompt}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => onRunCommand(cmd.prompt)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-blue-700 hover:bg-blue-800 text-white rounded-lg transition-colors min-h-[36px]"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>{copy.runCommand}</span>
                    </button>

                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-mono tabular-nums text-slate-400 me-1">
                        {cmd.date}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleEdit(cmd)}
                        aria-label={copy.edit}
                        title={copy.edit}
                        className="p-2 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded-lg transition-colors min-h-[36px] min-w-[36px] flex items-center justify-center"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteCommand(cmd.id)}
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
