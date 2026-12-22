import type { CollectionEntry } from "astro:content";
import { getLocalizedSlug, sortDocs } from "@/utils/contentRouting";

export type DocsTier = "foundation" | "advanced";

export type DocsNavGroupDef = {
  id: string;
  tier: DocsTier;
  defaultOpen: boolean;
  slugs: readonly string[];
  labels: Record<string, string>;
};

export type ResolvedDocsNavGroup = {
  id: string;
  tier: DocsTier;
  label: string;
  defaultOpen: boolean;
  docs: CollectionEntry<"docs">[];
};

const tierLabels: Record<string, Record<DocsTier, string>> = {
  en: {
    foundation: "Foundation · Start here",
    advanced: "Advanced · By topic",
  },
  "zh-hant": {
    foundation: "基礎 · 從這裡開始",
    advanced: "進階 · 分門別類",
  },
  "zh-hans": {
    foundation: "基础 · 从这里开始",
    advanced: "进阶 · 分门别类",
  },
  ja: {
    foundation: "基礎 · ここから始める",
    advanced: "応用 · トピック別",
  },
  ko: {
    foundation: "기초 · 여기서 시작",
    advanced: "심화 · 주제별",
  },
  fr: {
    foundation: "Bases · Commencer ici",
    advanced: "Avancé · Par thème",
  },
  de: {
    foundation: "Grundlagen · Hier starten",
    advanced: "Fortgeschritten · Nach Thema",
  },
};

const quickPathUi: Record<
  string,
  {
    eyebrow: string;
    title: string;
    steps: { num: string; title: string; desc: string; slug: string }[];
  }
> = {
  en: {
    eyebrow: "Zero-friction path",
    title: "Up and running in 3 steps",
    steps: [
      {
        num: "01",
        title: "Deploy with Docker",
        desc: "Start the gateway and Admin UI with one compose command.",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "Connect DB & issue key",
        desc: "Add your database and generate a scoped read-only MCP key.",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "Connect your AI client",
        desc: "Plug into Claude, Cursor, or VS Code and run your first query.",
        slug: "mcp/client-onboarding",
      },
    ],
  },
  "zh-hant": {
    eyebrow: "最小摩擦力路線",
    title: "3 步驟跑起你的 AI 資料庫",
    steps: [
      {
        num: "01",
        title: "Docker 部署啟動",
        desc: "一行指令啟動閘道服務與 Admin 管理介面。",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "連資料庫並發金鑰",
        desc: "在後台新增資料庫連線，核發唯讀的受限 MCP Key。",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "接上 AI 用戶端",
        desc: "設定 Claude、Cursor 或 VS Code，立即跑第一次查詢。",
        slug: "mcp/client-onboarding",
      },
    ],
  },
  "zh-hans": {
    eyebrow: "最小摩擦力路线",
    title: "3 步骤跑起你的 AI 数据库",
    steps: [
      {
        num: "01",
        title: "Docker 部署启动",
        desc: "一行命令启动网关服务与 Admin 管理界面。",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "连数据库并发密钥",
        desc: "在后台新增数据库连接，签发只读的受限 MCP Key。",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "接上 AI 客户端",
        desc: "配置 Claude、Cursor 或 VS Code，立即执行首次查询。",
        slug: "mcp/client-onboarding",
      },
    ],
  },
  ja: {
    eyebrow: "最短ルート",
    title: "3 ステップですぐに開始",
    steps: [
      {
        num: "01",
        title: "Docker で起動",
        desc: "1 コマンドでゲートウェイと管理画面を立ち上げます。",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "DB 接続とキー発行",
        desc: "管理画面から読み取り専用の MCP キーを発行。",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "AI クライアント接続",
        desc: "Claude / Cursor / VS Code から最初のクエリを実行。",
        slug: "mcp/client-onboarding",
      },
    ],
  },
  ko: {
    eyebrow: "최소 마찰 경로",
    title: "3단계로 바로 시작하기",
    steps: [
      {
        num: "01",
        title: "Docker로 배포",
        desc: "한 줄 명령으로 게이트웨이와 Admin UI를 실행합니다.",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "DB 연결 및 키 발급",
        desc: "관리 화면에서 읽기 전용 MCP 키를 발급합니다.",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "AI 클라이언트 연결",
        desc: "Claude, Cursor, VS Code에서 첫 쿼리를 실행하세요.",
        slug: "mcp/client-onboarding",
      },
    ],
  },
  fr: {
    eyebrow: "Parcours sans friction",
    title: "Prêt en 3 étapes",
    steps: [
      {
        num: "01",
        title: "Déployer avec Docker",
        desc: "Lancez la passerelle et l’interface Admin en une commande.",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "Connecter la BDD & clé",
        desc: "Créez une clé MCP en lecture seule à portée limitée.",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "Connecter votre IA",
        desc: "Reliez Claude, Cursor ou VS Code et testez.",
        slug: "mcp/client-onboarding",
      },
    ],
  },
  de: {
    eyebrow: "Reibungsloser Start",
    title: "In 3 Schritten startklar",
    steps: [
      {
        num: "01",
        title: "Mit Docker starten",
        desc: "Gateway und Admin-UI mit einem Befehl hochfahren.",
        slug: "operations/deployment",
      },
      {
        num: "02",
        title: "DB verbinden & Key",
        desc: "Schreibgeschützten MCP-Key im Admin-UI ausstellen.",
        slug: "administration/mcp-keys",
      },
      {
        num: "03",
        title: "KI-Client verbinden",
        desc: "Claude, Cursor oder VS Code verbinden und abfragen.",
        slug: "mcp/client-onboarding",
      },
    ],
  },
};

/**
 * Single source of truth for the docs learning order:
 * lowest friction (Foundation: Quick Start, Docker, Admin UI) -> deep dive (Advanced: by topic).
 * Existing URLs remain untouched for SEO & backwards compatibility.
 */
export const docsNavGroups: readonly DocsNavGroupDef[] = [
  {
    id: "start",
    tier: "foundation",
    defaultOpen: true,
    slugs: [
      "getting-started/introduction",
      "getting-started/quick-start",
      "operations/deployment",
      "mcp/client-onboarding",
    ],
    labels: {
      en: "Start & Docker",
      "zh-hant": "快速開始與 Docker",
      "zh-hans": "快速开始与 Docker",
      ja: "はじめに・Docker",
      ko: "시작하기 및 Docker",
      fr: "Démarrer & Docker",
      de: "Start & Docker",
    },
  },
  {
    id: "admin",
    tier: "foundation",
    defaultOpen: true,
    slugs: [
      "administration/overview",
      "administration/database-management",
      "administration/mcp-keys",
      "administration/custom-tools",
      "administration/semantic-metadata",
      "administration/audit",
      "administration/members-roles",
      "administration/permissions",
      "administration/security-policies",
      "administration/operability",
    ],
    labels: {
      en: "Admin UI Guide",
      "zh-hant": "Admin 管理介面用法",
      "zh-hans": "Admin 管理界面用法",
      ja: "Admin 管理画面ガイド",
      ko: "Admin 관리 화면 가이드",
      fr: "Guide Admin UI",
      de: "Admin-UI-Anleitung",
    },
  },
  {
    id: "security-dml",
    tier: "advanced",
    defaultOpen: false,
    slugs: [
      "sql-compiler/safe-dml",
      "security/overview",
      "security/oidc-mfa",
    ],
    labels: {
      en: "Security & Safe DML",
      "zh-hant": "安全與資料寫入",
      "zh-hans": "安全与数据写入",
      ja: "セキュリティ・Safe DML",
      ko: "보안 및 Safe DML",
      fr: "Sécurité & Safe DML",
      de: "Sicherheit & Safe DML",
    },
  },
  {
    id: "integrate",
    tier: "advanced",
    defaultOpen: false,
    slugs: [
      "integration/aspnet-core",
      "integration/management-api-keys",
      "mcp/tools-reference",
      "development/architecture",
    ],
    labels: {
      en: "Integration & Architecture",
      "zh-hant": "系統整合與架構",
      "zh-hans": "系统集成与架构",
      ja: "連携・アーキテクチャ",
      ko: "통합 및 아키텍처",
      fr: "Intégration & architecture",
      de: "Integration & Architektur",
    },
  },
  {
    id: "ops",
    tier: "advanced",
    defaultOpen: false,
    slugs: [
      "operations/configuration",
      "operations/distributed-deployment",
      "operations/observability",
    ],
    labels: {
      en: "Ops & Scaling",
      "zh-hant": "組態、擴展與監控",
      "zh-hans": "配置、扩展与监控",
      ja: "設定・スケール・監視",
      ko: "설정, 확장 및 모니터링",
      fr: "Configuration & observabilité",
      de: "Konfiguration & Betrieb",
    },
  },
  {
    id: "compiler",
    tier: "advanced",
    defaultOpen: false,
    slugs: [
      "sql-compiler/execution-model",
      "sql-compiler/database-dialects",
      "sql-compiler/sql-support",
    ],
    labels: {
      en: "SQL Compiler Deep Dive",
      "zh-hant": "SQL 編譯器原理",
      "zh-hans": "SQL 编译器原理",
      ja: "SQL コンパイラ詳細",
      ko: "SQL 컴파일러 심화",
      fr: "Compilateur SQL",
      de: "SQL-Compiler-Details",
    },
  },
  {
    id: "reference",
    tier: "advanced",
    defaultOpen: false,
    slugs: [
      "reference/troubleshooting",
      "reference/upgrade-guide",
      "reference/api-reference",
      "reference/admin-api-contracts",
    ],
    labels: {
      en: "Reference & Troubleshooting",
      "zh-hant": "技術參考與疑難排解",
      "zh-hans": "技术参考与故障排查",
      ja: "リファレンス・トラブル対応",
      ko: "참조 및 문제 해결",
      fr: "Référence & dépannage",
      de: "Referenz & Fehlerbehebung",
    },
  },
];

export function getDocsTierLabel(locale: string, tier: DocsTier): string {
  const dict = tierLabels[locale] ?? tierLabels.en;
  return dict[tier];
}

export function getDocsQuickPath(locale: string) {
  return quickPathUi[locale] ?? quickPathUi.en;
}

export function buildDocsNavGroups(
  docs: CollectionEntry<"docs">[],
  locale: string
): ResolvedDocsNavGroup[] {
  const bySlug = new Map<string, CollectionEntry<"docs">>();
  for (const doc of docs) {
    bySlug.set(getLocalizedSlug(doc.id, "docs"), doc);
  }

  const placed = new Set<string>();
  const resolved: ResolvedDocsNavGroup[] = [];

  for (const def of docsNavGroups) {
    const groupDocs: CollectionEntry<"docs">[] = [];
    for (const slug of def.slugs) {
      const doc = bySlug.get(slug);
      if (doc) {
        groupDocs.push(doc);
        placed.add(slug);
      }
    }
    if (groupDocs.length > 0) {
      resolved.push({
        id: def.id,
        tier: def.tier,
        label: def.labels[locale] ?? def.labels.en,
        defaultOpen: def.defaultOpen,
        docs: groupDocs,
      });
    }
  }

  // Fallback for any new doc not yet listed above so nothing ever gets hidden.
  const leftovers = sortDocs(
    docs.filter(doc => !placed.has(getLocalizedSlug(doc.id, "docs"))),
    locale
  );
  if (leftovers.length > 0) {
    resolved.push({
      id: "other",
      tier: "advanced",
      label: docsNavGroups[docsNavGroups.length - 1].labels[locale] ?? "Other",
      defaultOpen: false,
      docs: leftovers,
    });
  }

  return resolved;
}

export function getOrderedDocs(
  docs: CollectionEntry<"docs">[],
  locale: string
): CollectionEntry<"docs">[] {
  return buildDocsNavGroups(docs, locale).flatMap(group => group.docs);
}

export function findDocGroupLabel(
  docs: CollectionEntry<"docs">[],
  locale: string,
  slug: string
): string | undefined {
  for (const group of buildDocsNavGroups(docs, locale)) {
    if (group.docs.some(doc => getLocalizedSlug(doc.id, "docs") === slug)) {
      return group.label;
    }
  }
  return undefined;
}
