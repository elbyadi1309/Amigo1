import type {
  AgreementRule,
  AppLang,
  ChatMessage,
  ExecutedAction,
  GroundedSource,
  LearnedSkill,
} from "../types";

export interface AgentActionCallbacks {
  onAddRule: (title: string, rule: string) => void;
  onSaveCommand: (name: string, prompt: string, description?: string) => void;
  onLearnSkill?: (skill: Omit<LearnedSkill, "id" | "createdAt">) => void;
}

export interface AgentResponse {
  reply: string;
  actions: ExecutedAction[];
  sources: GroundedSource[];
  isError?: boolean;
}

export interface FeatureConsultResult {
  understood: string;
  questionsToUser: string[];
}

export async function askAmigoAgent(
  messages: (Pick<ChatMessage, "sender" | "text"> &
    Partial<Pick<ChatMessage, "id" | "isError">>)[],
  userContextSummary: string,
  callbacks: AgentActionCallbacks,
  lang: AppLang = "ar",
  learnedSkills: LearnedSkill[] = [],
  agreementRules: AgreementRule[] = []
): Promise<AgentResponse> {
  try {
    const cleanMessages = messages
      .filter((m) => !m.isError && !(m.id && m.id.startsWith("welcome-")))
      .slice(-16)
      .map((m) => ({
        sender: m.sender,
        text: m.text,
      }));

    const activeRules = agreementRules
      .filter((r) => r.enabled)
      .map((r) => ({ title: r.title, rule: r.rule }));

    const response = await fetch("/api/amigo", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        messages: cleanMessages,
        userContextSummary,
        learnedSkills: learnedSkills.map((s) => ({
          skillName: s.skillName,
          rules: s.rules,
          requiredFields: s.requiredFields,
        })),
        agreementRules: activeRules,
        lang,
      }),
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      return {
        reply:
          typeof data?.error === "string" && data.error.trim()
            ? data.error
            : lang === "fr"
              ? "Impossible de contacter l’assistant pour le moment."
              : "تعذّر الاتصال بالمساعد الذكي حالياً.",
        actions: [],
        sources: [],
        isError: true,
      };
    }

    const actions: ExecutedAction[] = Array.isArray(data?.actions) ? data.actions : [];
    const sources: GroundedSource[] = Array.isArray(data?.sources)
      ? data.sources.filter(
          (s: unknown): s is GroundedSource =>
            Boolean(s) &&
            typeof (s as GroundedSource).url === "string" &&
            ((s as GroundedSource).url.startsWith("https://") ||
              (s as GroundedSource).url.startsWith("http://"))
        )
      : [];

    const fallbackSummaries: string[] = [];

    for (const action of actions) {
      if (action.type === "addAgreementRule" && action.rule) {
        const title = action.title?.trim() || (lang === "fr" ? "Règle d’accord" : "قاعدة اتفاق");
        callbacks.onAddRule(title, action.rule);
        fallbackSummaries.push(
          lang === "fr"
            ? `Règle d’accord « ${title} » enregistrée et activée.`
            : `تم اعتماد قاعدة الاتفاق "${title}" وتفعيلها.`
        );
      } else if (action.type === "saveCommand" && action.prompt) {
        const name = action.name?.trim() || (lang === "fr" ? "Commande" : "أمر محفوظ");
        callbacks.onSaveCommand(name, action.prompt, action.description);
        fallbackSummaries.push(
          lang === "fr"
            ? `Commande « ${name} » enregistrée dans votre liste.`
            : `تم حفظ الأمر "${name}" في خانة الأوامر.`
        );
      } else if (
        action.type === "learnAndBuildSkill" &&
        action.skillName &&
        action.understoodSummary
      ) {
        callbacks.onLearnSkill?.({
          skillName: action.skillName,
          understoodSummary: action.understoodSummary,
          rules: Array.isArray(action.rules) ? action.rules : [],
          requiredFields: Array.isArray(action.requiredFields)
            ? action.requiredFields
            : [],
        });
        fallbackSummaries.push(
          lang === "fr"
            ? `Compétence « ${action.skillName} » apprise et enregistrée avec ses règles et champs.`
            : `تم تعلم الخاصية الجديدة "${action.skillName}" وحفظ قواعدها وأدواتها في نظامي بنجاح.`
        );
      }
    }

    const replyText =
      typeof data?.reply === "string" && data.reply.trim()
        ? data.reply.trim()
        : fallbackSummaries.length > 0
          ? fallbackSummaries.join("\n")
          : lang === "fr"
            ? "Précisez votre demande et je l'apprendrai étape par étape."
            : "وضّح لي طلبك وسأتعلمه خطوة بخطوة.";

    return { reply: replyText, actions, sources };
  } catch (error) {
    console.error("Amigo Agent Error:", error);
    return {
      reply:
        lang === "fr"
          ? "Erreur réseau lors de la connexion au serveur AMIGO1."
          : "حدث خطأ في الاتصال بالخادم. يرجى المحاولة مرة أخرى.",
      actions: [],
      sources: [],
      isError: true,
    };
  }
}

export async function consultGeminiForNewFeature(
  unknownRequest: string,
  existingSkills: LearnedSkill[],
  lang: AppLang = "ar"
): Promise<FeatureConsultResult> {
  const response = await fetch("/api/amigo/consult", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      unknownRequest,
      existingSkills: existingSkills.map((s) => s.skillName),
      lang,
    }),
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      typeof data?.error === "string" && data.error.trim()
        ? data.error
        : lang === "fr"
          ? "Impossible d’analyser la demande pour le moment."
          : "تعذّر تحليل الخاصية الجديدة حالياً."
    );
  }

  return {
    understood: typeof data?.understood === "string" ? data.understood : "",
    questionsToUser: Array.isArray(data?.questionsToUser)
      ? data.questionsToUser.filter((q: unknown): q is string => typeof q === "string")
      : [],
  };
}
