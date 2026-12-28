import "dotenv/config";
import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === "production";

const apiKey = process.env.GEMINI_API_KEY;
const ai = new GoogleGenAI({
  apiKey: apiKey || "",
  httpOptions: { headers: { "User-Agent": "aistudio-build" } },
});

function safeTrim(value: unknown, maxLen: number): string {
  if (typeof value !== "string") return "";
  return value.trim().slice(0, maxLen);
}

function safeStringArray(value: unknown, maxItems = 12, maxLen = 240): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => safeTrim(item, maxLen))
    .filter((s) => s.length > 0)
    .slice(0, maxItems);
}

function isSafeHttpUrl(url: string): boolean {
  return url.startsWith("https://") || url.startsWith("http://");
}

const AMIGO_FUNCTION_TOOLS = [
  {
    type: "function" as const,
    name: "addAgreementRule",
    description:
      "حفظ واعتماد قاعدة اتفاق جديدة بين المستخدم وAMIGO1 بعد موافقة المستخدم الصريحة على الفهم.",
    parameters: {
      type: "object",
      properties: {
        title: { type: "string", description: "عنوان قاعدة الاتفاق" },
        rule: {
          type: "string",
          description: "نص القاعدة الدقيقة التي يجب على المساعد الالتزام بها دائماً",
        },
      },
      required: ["title", "rule"],
    },
  },
  {
    type: "function" as const,
    name: "saveCommand",
    description:
      "حفظ أمر جاهز وقابل للتشغيل لاحقاً في خانة الأوامر بعد موافقة المستخدم الصريحة على الفهم.",
    parameters: {
      type: "object",
      properties: {
        name: { type: "string", description: "اسم الأمر" },
        prompt: { type: "string", description: "نص الأمر الذي سيُنفّذ عند تشغيله" },
        description: { type: "string", description: "وصف مختصر للأمر (اختياري)" },
      },
      required: ["name", "prompt"],
    },
  },
  {
    type: "function" as const,
    name: "learnAndBuildSkill",
    description:
      "بناء وحفظ خاصية أو مهارة جديدة في التطبيق فقط بعد أن يؤكد المستخدم أن المساعد فهمها بشكل صحيح.",
    parameters: {
      type: "object",
      properties: {
        skillName: { type: "string", description: "اسم الخاصية الجديدة" },
        understoodSummary: { type: "string", description: "ملخص ما فهمه المساعد" },
        rules: {
          type: "array",
          items: { type: "string" },
          description: "القواعد والخطوات التي حددها المستخدم لتشغيل الخاصية",
        },
        requiredFields: {
          type: "array",
          items: { type: "string" },
          description: "الأدوات أو الخانات التي سيحتاجها المساعد لتنفيذ الخاصية",
        },
      },
      required: ["skillName", "understoodSummary", "rules", "requiredFields"],
    },
  },
];

interface GroundedSource {
  url: string;
  title?: string;
}

interface ExecutedAction {
  type: "addAgreementRule" | "saveCommand" | "learnAndBuildSkill";
  title?: string;
  rule?: string;
  name?: string;
  prompt?: string;
  description?: string;
  skillName?: string;
  understoodSummary?: string;
  rules?: string[];
  requiredFields?: string[];
}

interface IncomingHistoryItem {
  sender: "user" | "ai";
  text: string;
}

function extractSources(steps: any[]): GroundedSource[] {
  const seen = new Set<string>();
  const out: GroundedSource[] = [];
  for (const step of steps ?? []) {
    if (step?.type === "model_output") {
      for (const block of step?.content ?? []) {
        if (block?.type === "text") {
          for (const ann of block?.annotations ?? []) {
            if (
              ann?.type === "url_citation" &&
              typeof ann.url === "string" &&
              isSafeHttpUrl(ann.url) &&
              !seen.has(ann.url)
            ) {
              seen.add(ann.url);
              out.push({
                url: ann.url,
                title: typeof ann.title === "string" ? ann.title : undefined,
              });
            }
          }
        }
      }
    }
  }
  return out.slice(0, 6);
}

function buildSystemInstruction(
  userContextSummary: string,
  skillsMemory: string,
  agreementRulesMemory: string,
  preferredLang: string
): string {
  const confirmPhrase =
    preferredLang === "fr"
      ? "Ai-je bien compris votre demande pour passer à l'étape suivante ?"
      : "هل فهمت طلبك بشكل صحيح لننتقل للمرحلة الموالية؟";

  return `أنت AMIGO1، مساعد ذكي شخصي واسع المعرفة يتعلم ويتطور بأوامر صاحبه فقط.
تتحدث بلغة المستخدم (العربية أو الفرنسية) بطلاقة ووضوح ودفء، وبدون ردود آلية مكررة.
يمكنك البحث في الويب عبر أداة Google Search المدمجة عندما تحتاج معلومات حديثة أو خطوات دقيقة حول أي موضوع.
اللغة الافتراضية للواجهة حالياً: ${preferredLang === "fr" ? "الفرنسية" : "العربية"}.

ملاحظة: أقسام التطبيق الحالية هي: المساعد، مهاراتي، قواعد الاتفاق، والأوامر (المستخدم لديه تطبيق آخر منفصل للوثائق والخزنة).

قواعد الاتفاق الملزمة مع صاحب التطبيق (التزم بها في كل رد):
${agreementRulesMemory}

المهارات والقواعد التي تعلمتها حتى الآن:
${skillsMemory}

قواعد عملك الصارمة (ممنوع مخالفتها):
1. لا تنفذ أي أمر تعديل أو حفظ مباشرة في المرة الأولى أبداً (addAgreementRule أو saveCommand أو learnAndBuildSkill).
2. أولاً: اذكر ما فهمته من كلام المستخدم والخطوات الدقيقة، واسأله: "${confirmPhrase}".
3. إذا طلب المستخدم مهمة جديدة لا تملك أداتها حالياً: اعترف بوضوح أنك لا تعرفها بعد، واعرض ما فهمته، واطلب القواعد والمعطيات المطلوبة لتعلمها وبنائها.
4. فقط عندما يرد المستخدم بالموافقة الصريحة ("نعم"، "صحيح"، "موافق"، "مر للمرحلة الموالية"، "oui"، "d'accord"، "vas-y")، استدعِ الأداة المناسبة لتنفيذ الأمر.
5. بالنسبة لأسئلة المعرفة العامة، الشروحات، والبحث عن الخطوات والمعلومات: أجب فوراً بشكل شامل ودقيق ومنظم على شكل خطوات عملية واضحة (واستفد من البحث المباشر عند الحاجة).

بيانات المستخدم الحالية داخل التطبيق:
${userContextSummary}`;
}

function isExplicitConfirmation(text: string): boolean {
  const normalized = text.trim().toLowerCase();
  const patterns = [
    /\b(oui|d'accord|exact|exactement|parfait|valide|confirme|confirmer|vas-y|go|ok|okay|yes)\b/i,
    /نعم|صحيح|موافق|أوافق|تمام|أكيد|مضبوط|مر للمرحلة|انتقل للمرحلة|أؤكد|نفذ|نفّذ|اعتمد|ممتاز/,
  ];
  return patterns.some((re) => re.test(normalized));
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: "1mb" }));

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/github/status", (_req, res) => {
    const token = (process.env.GITHUB_TOKEN || "").trim();
    const repoRaw = (process.env.GITHUB_REPO || "").trim();
    const repo = /^[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+$/.test(repoRaw) ? repoRaw : "";
    const branchRaw = (process.env.GITHUB_BRANCH || "main").trim();
    const branch = /^[A-Za-z0-9_./-]{1,120}$/.test(branchRaw) ? branchRaw : "main";
    res.json({
      configured: Boolean(token),
      repo: repo || null,
      branch,
    });
  });

  app.post("/api/amigo", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            "لم يتم العثور على مفتاح GEMINI_API_KEY في الخادم. يرجى إعداده في لوحة Settings > Secrets.",
        });
      }

      const userContextSummary = safeTrim(req.body?.userContextSummary, 6000);
      const preferredLang = req.body?.lang === "fr" ? "fr" : "ar";

      let conversationSteps: any[] = [];

      if (Array.isArray(req.body?.messages) && req.body.messages.length > 0) {
        const recentMessages = req.body.messages.slice(-16) as IncomingHistoryItem[];
        for (const entry of recentMessages) {
          if (!entry || (entry.sender !== "user" && entry.sender !== "ai")) continue;
          const text = safeTrim(entry.text, 4000);
          if (!text) continue;
          conversationSteps.push({
            type: entry.sender === "user" ? "user_input" : "model_output",
            content: [{ type: "text", text }],
          });
        }
        const lastStep = conversationSteps[conversationSteps.length - 1];
        if (!lastStep || lastStep.type !== "user_input") {
          return res.status(400).json({ error: "Last message must be from the user." });
        }
      } else {
        const message = safeTrim(req.body?.message, 4000);
        const rawHistory: unknown[] = Array.isArray(req.body?.history)
          ? req.body.history.slice(-12)
          : [];

        if (!message) {
          return res.status(400).json({ error: "Message is required." });
        }

        for (const item of rawHistory) {
          const entry = item as IncomingHistoryItem;
          if (!entry || (entry.sender !== "user" && entry.sender !== "ai")) continue;
          const text = safeTrim(entry.text, 2000);
          if (!text) continue;
          conversationSteps.push({
            type: entry.sender === "user" ? "user_input" : "model_output",
            content: [{ type: "text", text }],
          });
        }

        conversationSteps.push({
          type: "user_input",
          content: [{ type: "text", text: message }],
        });
      }

      const rawSkills: unknown[] = Array.isArray(req.body?.learnedSkills)
        ? req.body.learnedSkills.slice(0, 30)
        : [];

      const formattedSkills = rawSkills
        .map((item) => {
          const s = item as {
            skillName?: unknown;
            rules?: unknown;
            requiredFields?: unknown;
          };
          const name = safeTrim(s?.skillName, 120);
          if (!name) return "";
          const rules = safeStringArray(s?.rules, 10, 240);
          const fields = safeStringArray(s?.requiredFields, 10, 120);
          return `- مهارة [${name}]: القواعد (${rules.join(" | ") || "—"})، المعطيات المطلوبة (${fields.join(", ") || "—"})`;
        })
        .filter(Boolean);

      const skillsMemory =
        formattedSkills.length > 0
          ? formattedSkills.join("\n")
          : "لا توجد مهارات إضافية مكتسبة بعد.";

      const rawAgreementRules: unknown[] = Array.isArray(req.body?.agreementRules)
        ? req.body.agreementRules.slice(0, 40)
        : [];
      const formattedAgreementRules = rawAgreementRules
        .map((item) => {
          const r = item as { title?: unknown; rule?: unknown };
          const title = safeTrim(r?.title, 160);
          const rule = safeTrim(r?.rule, 600);
          if (!title && !rule) return "";
          return `- [${title || "قاعدة"}]: ${rule}`;
        })
        .filter(Boolean);
      const agreementRulesMemory =
        formattedAgreementRules.length > 0
          ? formattedAgreementRules.join("\n")
          : "لا توجد قواعد اتفاق مفعّلة بعد.";

      const systemInstruction = buildSystemInstruction(
        userContextSummary || "لا توجد بيانات محفوظة بعد.",
        skillsMemory,
        agreementRulesMemory,
        preferredLang
      );

      const lastUserText = (() => {
        const last = conversationSteps[conversationSteps.length - 1];
        return last?.content?.[0]?.text ?? "";
      })();
      const prevStep =
        conversationSteps.length >= 2
          ? conversationSteps[conversationSteps.length - 2]
          : null;
      const hasPriorAiConfirmation =
        prevStep?.type === "model_output" &&
        /هل فهمت|المرحلة الموالية|ai-je bien compris|étape suivante/i.test(
          prevStep.content?.[0]?.text ?? ""
        );
      const allowToolExecution =
        isExplicitConfirmation(lastUserText) &&
        (hasPriorAiConfirmation || /أؤكد|je confirme/i.test(lastUserText));

      const toolsForTurn: any[] = allowToolExecution
        ? [{ type: "google_search" as const }, ...AMIGO_FUNCTION_TOOLS]
        : [{ type: "google_search" as const }];

      const executedActions: ExecutedAction[] = [];
      let allSources: GroundedSource[] = [];
      let finalText = "";
      const maxTurns = allowToolExecution ? 3 : 1;

      for (let turn = 0; turn < maxTurns; turn++) {
        const interaction = await ai.interactions.create({
          model: "gemini-helium",
          system_instruction: systemInstruction,
          tools: toolsForTurn,
          input: conversationSteps,
          store: false,
        });

        const steps = interaction.steps ?? [];
        const stepSources = extractSources(steps);
        if (stepSources.length > 0) {
          allSources = stepSources;
        }

        const functionCalls = steps.filter(
          (step): step is Extract<typeof step, { type: "function_call" }> =>
            step.type === "function_call"
        );

        if (functionCalls.length === 0) {
          finalText = interaction.output_text ?? "";
          break;
        }

        const resultSteps: Array<{
          type: "function_result";
          call_id: string;
          name: string;
          result: string;
        }> = [];

        for (const call of functionCalls) {
          const args = (call.arguments ?? {}) as Record<string, unknown>;

          if (call.name === "addAgreementRule") {
            const title = safeTrim(args.title, 180) || "قاعدة اتفاق";
            const rule = safeTrim(args.rule, 2000);
            if (rule) {
              executedActions.push({ type: "addAgreementRule", title, rule });
              resultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({ status: "saved", title, rule }),
              });
            } else {
              resultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: "error",
                  message: "rule is required",
                }),
              });
            }
          } else if (call.name === "saveCommand") {
            const name = safeTrim(args.name, 160) || "أمر محفوظ";
            const prompt = safeTrim(args.prompt, 4000);
            const description = safeTrim(args.description, 400);
            if (prompt) {
              executedActions.push({
                type: "saveCommand",
                name,
                prompt,
                description,
              });
              resultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: "saved",
                  name,
                  prompt,
                  description,
                }),
              });
            } else {
              resultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: "error",
                  message: "prompt is required",
                }),
              });
            }
          } else if (call.name === "learnAndBuildSkill") {
            const skillName = safeTrim(args.skillName, 120);
            const understoodSummary = safeTrim(args.understoodSummary, 600);
            const rules = safeStringArray(args.rules, 12, 300);
            const requiredFields = safeStringArray(args.requiredFields, 10, 120);

            if (skillName && understoodSummary) {
              executedActions.push({
                type: "learnAndBuildSkill",
                skillName,
                understoodSummary,
                rules,
                requiredFields,
              });
              resultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: "learned",
                  skillName,
                  understoodSummary,
                  rules,
                  requiredFields,
                }),
              });
            } else {
              resultSteps.push({
                type: "function_result",
                call_id: call.id,
                name: call.name,
                result: JSON.stringify({
                  status: "error",
                  message: "skillName and understoodSummary are required",
                }),
              });
            }
          } else {
            resultSteps.push({
              type: "function_result",
              call_id: call.id,
              name: call.name,
              result: JSON.stringify({ error: `Unknown tool: ${call.name}` }),
            });
          }
        }

        conversationSteps = [...conversationSteps, ...steps, ...resultSteps];
        finalText = interaction.output_text ?? finalText;
      }

      return res.json({
        reply: finalText.trim(),
        actions: executedActions,
        sources: allSources,
      });
    } catch (error: unknown) {
      const err = error as { status?: number; message?: string };
      console.error("AMIGO1 API Error:", err?.message || error);

      if (err?.status === 401 || err?.status === 403) {
        return res.status(403).json({
          error:
            "تعذّر التحقق من مفتاح Gemini API. يرجى التحقق من المفتاح في لوحة Settings > Secrets.",
        });
      }

      if (err?.status === 429) {
        return res.status(429).json({
          error: "تم تجاوز حد الطلبات مؤقتاً. يرجى المحاولة بعد لحظات.",
        });
      }

      return res.status(500).json({
        error: err?.message || "حدث خطأ أثناء الاتصال بالمساعد الذكي.",
      });
    }
  });

  app.post("/api/amigo/consult", async (req, res) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({
          error:
            "لم يتم العثور على مفتاح GEMINI_API_KEY في الخادم. يرجى إعداده في لوحة Settings > Secrets.",
        });
      }

      const unknownRequest = safeTrim(req.body?.unknownRequest, 2000);
      const preferredLang = req.body?.lang === "fr" ? "fr" : "ar";
      const existingSkillNames = safeStringArray(req.body?.existingSkills, 30, 120);

      if (!unknownRequest) {
        return res.status(400).json({ error: "Request description is required." });
      }

      const prompt =
        preferredLang === "fr"
          ? `L'utilisateur souhaite ajouter cette nouvelle fonctionnalité : "${unknownRequest}".
Mes compétences actuelles : ${existingSkillNames.join(", ") || "Aucune"}.

En tant que conseiller technique de AMIGO1 :
1. Explique brièvement ce que tu as compris de l'objectif (champ "understood").
2. Formule 2 à 3 questions précises pour définir les règles et champs nécessaires (champ "questionsToUser").`
          : `المستخدم طلب مني تنفيذ هذه المهمة الجديدة: "${unknownRequest}".
مهاراتي الحالية: ${existingSkillNames.join(", ") || "لا يوجد"}.

بصفتك المستشار التقني لـ AMIGO1:
1. اشرح باختصار ما فهمته من هدف المستخدم (في حقل understood).
2. حدد 2 إلى 3 أسئلة دقيقة لمعرفة القواعد والأدوات والبيانات المطلوبة لبناء هذه الخاصية (في حقل questionsToUser).`;

      const interaction = await ai.interactions.create({
        model: "gemini-helium",
        input: prompt,
        store: false,
        response_format: {
          type: "text",
          mime_type: "application/json",
          schema: {
            type: "object",
            properties: {
              understood: { type: "string" },
              questionsToUser: {
                type: "array",
                items: { type: "string" },
              },
            },
            required: ["understood", "questionsToUser"],
          },
        },
      });

      const rawJson = interaction.output_text?.trim() || '{"understood":"","questionsToUser":[]}';
      const parsed = JSON.parse(rawJson) as {
        understood?: unknown;
        questionsToUser?: unknown;
      };

      return res.json({
        understood: safeTrim(parsed.understood, 1200),
        questionsToUser: safeStringArray(parsed.questionsToUser, 5, 400),
      });
    } catch (error: unknown) {
      const err = error as { status?: number; message?: string };
      console.error("AMIGO1 Consult Error:", err?.message || error);

      return res.status(err?.status === 429 ? 429 : err?.status === 403 ? 403 : 500).json({
        error: err?.message || "حدث خطأ أثناء تحليل الخاصية الجديدة.",
      });
    }
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, "dist");
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get("*", (_req, res) => {
        res.sendFile(path.join(distDir, "index.html"));
      });
    }
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AMIGO1 server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start AMIGO1 server:", err);
  process.exit(1);
});
