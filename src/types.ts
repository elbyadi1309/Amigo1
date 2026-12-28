export type AppTab = "chat" | "skills" | "rules" | "commands";
export type AppLang = "ar" | "fr";

export interface AgreementRule {
  id: string;
  title: string;
  rule: string;
  enabled: boolean;
  date: string;
}

export interface SavedCommand {
  id: string;
  name: string;
  prompt: string;
  description: string;
  date: string;
}

export interface LearnedSkill {
  id: string;
  skillName: string;
  understoodSummary: string;
  rules: string[];
  requiredFields: string[];
  createdAt: string;
}

export interface SkillEntry {
  id: string;
  skillId: string;
  values: Record<string, string>;
  createdAt: string;
}

export interface GroundedSource {
  url: string;
  title?: string;
}

export interface ExecutedAction {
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

export interface ChatMessage {
  id: string;
  sender: "user" | "ai";
  text: string;
  timestamp: string;
  actions?: ExecutedAction[];
  sources?: GroundedSource[];
  isError?: boolean;
}

export interface I18nCopy {
  brand: string;
  navChat: string;
  navSkills: string;
  navRules: string;
  navCommands: string;
  welcome: string;
  chatTitle: string;
  chatSubtitle: string;
  inputPlaceholder: string;
  send: string;
  thinking: string;
  clearChat: string;
  you: string;
  assistant: string;
  quickPromptsLabel: string;
  quickPrompts: string[];
  actionRuleCreated: string;
  actionCommandSaved: string;
  actionSkillLearned: string;
  openItem: string;
  save: string;
  cancel: string;
  edit: string;
  delete: string;
  noSearchResults: string;
  overviewRules: string;
  overviewCommands: string;
  overviewSkills: string;
  langSwitch: string;
  askInChat: string;
  rulesTitle: string;
  rulesSubtitle: string;
  newRule: string;
  ruleTitlePlaceholder: string;
  ruleBodyPlaceholder: string;
  rulesEmptyTitle: string;
  rulesEmptyDesc: string;
  searchRulesPlaceholder: string;
  ruleActive: string;
  rulePaused: string;
  commandsTitle: string;
  commandsSubtitle: string;
  newCommand: string;
  commandNamePlaceholder: string;
  commandDescPlaceholder: string;
  commandPromptPlaceholder: string;
  runCommand: string;
  commandsEmptyTitle: string;
  commandsEmptyDesc: string;
  searchCommandsPlaceholder: string;
  skillsTitle: string;
  skillsSubtitle: string;
  consultTitle: string;
  consultPlaceholder: string;
  consultBtn: string;
  consulting: string;
  understoodLabel: string;
  questionsLabel: string;
  answerPlaceholder: string;
  confirmBuildBtn: string;
  buildingSkill: string;
  skillsEmptyTitle: string;
  skillsEmptyDesc: string;
  rulesLabel: string;
  fieldsLabel: string;
  useSkill: string;
  closeForm: string;
  saveEntry: string;
  entriesLabel: string;
  noEntries: string;
  sourcesLabel: string;
  settingsTitle: string;
  settingsLanguage: string;
  settingsDataTitle: string;
  exportBackup: string;
  clearChatBtn: string;
  githubOptionalTitle: string;
  githubConnected: string;
  githubNotConnected: string;
  githubSafeNote: string;
  checkStatus: string;
  close: string;
}

export const COPY: Record<AppLang, I18nCopy> = {
  ar: {
    brand: "AMIGO1",
    navChat: "المساعد",
    navSkills: "مهاراتي",
    navRules: "قواعد الاتفاق",
    navCommands: "الأوامر",
    welcome:
      "أنا AMIGO1. اطلب مني أي معلومة أو أمر أو قاعدة اتفاق جديدة أو خاصية؛ سأعرض عليك ما فهمته أولاً، وبعد موافقتك ننتقل للمرحلة الموالية.",
    chatTitle: "المساعد الشخصي",
    chatSubtitle: "يلتزم بقواعد الاتفاق وينفذ أوامرك المحفوظة ومهاراتك المكتسبة.",
    inputPlaceholder: "اكتب طلبك هنا... (مثال: أضف قاعدة اتفاق جديدة أو احفظ أمراً)",
    send: "إرسال",
    thinking: "جاري التحليل...",
    clearChat: "محادثة جديدة",
    you: "أنت",
    assistant: "AMIGO1",
    quickPromptsLabel: "طلبات سريعة",
    quickPrompts: [
      "أضف قاعدة اتفاق: دائماً لخّص إجاباتك في نقاط قصيرة ومباشرة",
      "احفظ أمراً بعنوان خطة يومي يرتب لي أولويات اليوم في 3 مهام رئيسية",
      "أريد تعليمك خاصية جديدة لتتبع المصاريف الشهرية وتنبيهي عند تجاوز الميزانية",
    ],
    actionRuleCreated: "تم اعتماد قاعدة اتفاق",
    actionCommandSaved: "تم حفظ أمر",
    actionSkillLearned: "تم تعلم مهارة جديدة",
    openItem: "عرض",
    save: "حفظ",
    cancel: "إلغاء",
    edit: "تعديل",
    delete: "حذف",
    noSearchResults: "لا توجد نتائج مطابقة للبحث.",
    overviewRules: "القواعد",
    overviewCommands: "الأوامر",
    overviewSkills: "المهارات",
    langSwitch: "FR",
    askInChat: "اسأل المساعد",
    rulesTitle: "قواعد الاتفاق",
    rulesSubtitle: "القواعد الملزمة التي اتفقت عليها مع AMIGO1 ويتبعها في كل محادثة.",
    newRule: "قاعدة جديدة",
    ruleTitlePlaceholder: "عنوان القاعدة (مثال: أسلوب الرد)",
    ruleBodyPlaceholder: "اكتب تفاصيل القاعدة التي يجب على المساعد الالتزام بها...",
    rulesEmptyTitle: "لا توجد قواعد اتفاق بعد",
    rulesEmptyDesc: "أضف أول قاعدة اتفاق هنا أو اطلب من AMIGO1 تسجيلها عبر المحادثة.",
    searchRulesPlaceholder: "ابحث في قواعد الاتفاق...",
    ruleActive: "مفعّلة",
    rulePaused: "موقوفة",
    commandsTitle: "الأوامر",
    commandsSubtitle: "أوامرك الجاهزة والقابلة للتشغيل الفوري داخل المحادثة بنقرة واحدة.",
    newCommand: "أمر جديد",
    commandNamePlaceholder: "اسم الأمر (مثال: ترتيب أولويات اليوم)",
    commandDescPlaceholder: "وصف مختصر للأمر (اختياري)",
    commandPromptPlaceholder: "نص الأمر الذي سيُرسل إلى المساعد عند التشغيل...",
    runCommand: "تشغيل",
    commandsEmptyTitle: "لا توجد أوامر محفوظة بعد",
    commandsEmptyDesc: "أنشئ أوامرك المتكررة هنا لتشغيلها بسرعة أو اطلب من المساعد حفظها.",
    searchCommandsPlaceholder: "ابحث في الأوامر...",
    skillsTitle: "مهارات AMIGO1 المكتسبة",
    skillsSubtitle: "علّم المساعد خصائص جديدة ليحلّلها ويسألك عن قواعدها ثم يبنيها في نسختك.",
    consultTitle: "اقترح خاصية جديدة",
    consultPlaceholder: "مثال: أريد تتبع مصاريف السيارة الشهرية وتنبيهي إذا تجاوزت الميزانية",
    consultBtn: "تحليل الطلب",
    consulting: "جاري التحليل...",
    understoodLabel: "ما فهمه AMIGO1",
    questionsLabel: "أسئلة لتحديد القواعد والبيانات",
    answerPlaceholder: "اكتب إجابتك هنا...",
    confirmBuildBtn: "تأكيد وبناء المهارة",
    buildingSkill: "جاري بناء المهارة وحفظها...",
    skillsEmptyTitle: "لا توجد مهارات مخصصة بعد",
    skillsEmptyDesc: "اكتب فكرة خاصية جديدة بالأعلى ليحلّلها Gemini ويبنيها لك مع نموذج إدخال جاهز.",
    rulesLabel: "القواعد",
    fieldsLabel: "الحقول المطلوبة",
    useSkill: "تشغيل",
    closeForm: "إغلاق",
    saveEntry: "حفظ السجل",
    entriesLabel: "السجلات المحفوظة",
    noEntries: "لا توجد سجلات لهذه المهارة بعد.",
    sourcesLabel: "المصادر",
    settingsTitle: "الإعدادات",
    settingsLanguage: "لغة الواجهة",
    settingsDataTitle: "البيانات المحلية",
    exportBackup: "تصدير نسخة احتياطية (JSON)",
    clearChatBtn: "مسح سجل المحادثة",
    githubOptionalTitle: "ربط GitHub (اختياري)",
    githubConnected: "متصل عبر الخادم",
    githubNotConnected: "غير مفعّل حالياً",
    githubSafeNote:
      "للحفاظ على أمان حسابك، لا يُدخل أو يُحفظ GITHUB_TOKEN داخل المتصفح. عند الحاجة لتفعيل الربط مستقبلاً، أضفه في لوحة Settings > Secrets داخل منصة التشغيل.",
    checkStatus: "التحقق من الحالة",
    close: "إغلاق",
  },
  fr: {
    brand: "AMIGO1",
    navChat: "Assistant",
    navSkills: "Compétences",
    navRules: "Règles",
    navCommands: "Commandes",
    welcome:
      "Je suis AMIGO1. Demandez-moi une information, enregistrez une règle d’accord, une commande ou apprenez-moi une compétence : j’explique d’abord ce que j’ai compris, puis on passe à l’étape suivante après votre accord.",
    chatTitle: "Assistant personnel",
    chatSubtitle: "Respecte vos règles d’accord et exécute vos commandes enregistrées.",
    inputPlaceholder: "Écrivez votre demande... (ex. ajoute une règle ou une commande)",
    send: "Envoyer",
    thinking: "Analyse en cours...",
    clearChat: "Nouvelle discussion",
    you: "Vous",
    assistant: "AMIGO1",
    quickPromptsLabel: "Actions rapides",
    quickPrompts: [
      "Ajoute une règle d’accord : réponds toujours de manière concise en points clés",
      "Enregistre une commande intitulée Plan du jour pour organiser mes 3 priorités",
      "Je veux t’apprendre une nouvelle compétence pour suivre mon budget mensuel",
    ],
    actionRuleCreated: "Règle d’accord ajoutée",
    actionCommandSaved: "Commande enregistrée",
    actionSkillLearned: "Nouvelle compétence apprise",
    openItem: "Ouvrir",
    save: "Enregistrer",
    cancel: "Annuler",
    edit: "Modifier",
    delete: "Supprimer",
    noSearchResults: "Aucun résultat pour cette recherche.",
    overviewRules: "Règles",
    overviewCommands: "Commandes",
    overviewSkills: "Compétences",
    langSwitch: "عربي",
    askInChat: "Demander à AMIGO1",
    rulesTitle: "Règles d’accord",
    rulesSubtitle: "Les règles obligatoires convenues avec AMIGO1 et appliquées à chaque discussion.",
    newRule: "Nouvelle règle",
    ruleTitlePlaceholder: "Titre de la règle (ex. Style de réponse)",
    ruleBodyPlaceholder: "Décrivez la règle que l’assistant doit respecter...",
    rulesEmptyTitle: "Aucune règle d’accord",
    rulesEmptyDesc: "Ajoutez votre première règle ici ou demandez à AMIGO1 de la créer via le chat.",
    searchRulesPlaceholder: "Rechercher une règle...",
    ruleActive: "Active",
    rulePaused: "En pause",
    commandsTitle: "Commandes",
    commandsSubtitle: "Vos commandes prêtes à lancer immédiatement dans l’assistant en un clic.",
    newCommand: "Nouvelle commande",
    commandNamePlaceholder: "Nom de la commande (ex. Plan du jour)",
    commandDescPlaceholder: "Courte description (optionnel)",
    commandPromptPlaceholder: "Texte de la commande envoyé à l’assistant...",
    runCommand: "Exécuter",
    commandsEmptyTitle: "Aucune commande enregistrée",
    commandsEmptyDesc: "Créez vos commandes récurrentes ici pour les lancer rapidement.",
    searchCommandsPlaceholder: "Rechercher une commande...",
    skillsTitle: "Compétences apprises",
    skillsSubtitle: "Apprenez de nouvelles fonctionnalités à AMIGO1 : il clarifie les règles puis les construit ici.",
    consultTitle: "Proposer une nouvelle fonctionnalité",
    consultPlaceholder: "Ex. : suivre les dépenses mensuelles de la voiture et m'alerter si je dépasse le budget",
    consultBtn: "Analyser la demande",
    consulting: "Analyse en cours...",
    understoodLabel: "Ce que AMIGO1 a compris",
    questionsLabel: "Questions pour préciser les règles et champs",
    answerPlaceholder: "Votre réponse...",
    confirmBuildBtn: "Confirmer et construire",
    buildingSkill: "Construction de la compétence...",
    skillsEmptyTitle: "Aucune compétence personnalisée",
    skillsEmptyDesc: "Décrivez une idée ci-dessus : Gemini l'analysera et créera la compétence avec son formulaire.",
    rulesLabel: "Règles",
    fieldsLabel: "Champs requis",
    useSkill: "Utiliser",
    closeForm: "Fermer",
    saveEntry: "Enregistrer",
    entriesLabel: "Entrées enregistrées",
    noEntries: "Aucune entrée pour cette compétence.",
    sourcesLabel: "Sources",
    settingsTitle: "Paramètres",
    settingsLanguage: "Langue de l’interface",
    settingsDataTitle: "Données locales",
    exportBackup: "Exporter une sauvegarde (JSON)",
    clearChatBtn: "Effacer l’historique du chat",
    githubOptionalTitle: "Connexion GitHub (optionnel)",
    githubConnected: "Connecté via le serveur",
    githubNotConnected: "Non configuré",
    githubSafeNote:
      "Pour votre sécurité, GITHUB_TOKEN n’est jamais saisi ni stocké dans le navigateur. Lorsque vous en aurez besoin, ajoutez-le dans Settings > Secrets.",
    checkStatus: "Vérifier le statut",
    close: "Fermer",
  },
};
