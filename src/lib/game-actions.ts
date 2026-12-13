import { z } from "zod";
import { addSimDays, formatSimDate } from "./calendar";
import { appendCashTransaction, appendPersonalTransaction } from "./economy";
import { buildFinanceSummary, creditBlockMessage, type ConsequenceRequest } from "./finance";
import { formatUsdCompact } from "./format";
import {
  WORLD_FACT_CATEGORIES,
  adjustRelationships,
  buildPrimitivesPromptContext,
} from "./primitives";
import type {
  AcquiredCompany,
  ActiveDirective,
  DivisionOverride,
  EmpireProject,
  EmpireState,
  PersonalActivity,
  PersonalAsset,
  PersonalCategory,
  PersonalIdea,
  PersonalLife,
  RecurringCashflow,
  SimCalendarDate,
  WorldFact,
} from "./types";

export const INITIAL_PERSONAL_CASH_USD = 750_000_000;
export const PROJECT_DOWN_PAYMENT_RATIO = 0.2;
export const PROJECT_INSTALLMENT_EVERY_DAYS = 5;
const MAX_ACTIVE_PROJECTS = 12;

export const PERSONAL_CATEGORIES = [
  "casal",
  "sensual",
  "compras",
  "viagem",
  "experiencia",
  "outro",
] as const;

const shortText = (min: number, max: number) => z.string().trim().min(min).max(max);

const StartProjectSchema = z.object({
  type: z.literal("start_project"),
  title: shortText(3, 120),
  description: shortText(5, 500),
  kind: z
    .enum(["sede", "construcao", "campanha", "tecnologia", "evento", "outro"])
    .default("outro"),
  location: shortText(2, 200).optional(),
  divisionId: shortText(2, 40).optional(),
  totalCostUsd: z.number().finite().min(10_000).max(150e9),
  durationDays: z.number().finite().min(1).max(1080),
  onComplete: z.enum(["none", "set_group_hq", "set_division_hq"]).default("none"),
});

const CancelProjectSchema = z.object({
  type: z.literal("cancel_project"),
  projectId: shortText(2, 80),
});

const SetDivisionCeoSchema = z.object({
  type: z.literal("set_division_ceo"),
  divisionId: shortText(2, 40),
  ceoName: shortText(2, 80),
  ceoTitle: shortText(2, 80).optional(),
});

const SetDivisionHqSchema = z.object({
  type: z.literal("set_division_hq"),
  divisionId: shortText(2, 40),
  headquarters: shortText(2, 200),
});

const PersonalActivitySchema = z.object({
  type: z.literal("personal_activity"),
  title: shortText(3, 120),
  description: shortText(5, 400),
  category: z.enum(PERSONAL_CATEGORIES).default("outro"),
  priceUsd: z.number().finite().min(0).max(5e9),
  durationDays: z.number().finite().min(1).max(120),
  withSofia: z.boolean().default(true),
  payFrom: z.enum(["personal", "group"]).default("personal"),
});

const PersonalPurchaseSchema = z.object({
  type: z.literal("personal_purchase"),
  name: shortText(2, 120),
  description: shortText(3, 400),
  category: z.enum(PERSONAL_CATEGORIES).default("compras"),
  priceUsd: z.number().finite().min(1).max(5e9),
  payFrom: z.enum(["personal", "group"]).default("personal"),
});

const clampRange = (min: number, max: number) =>
  z
    .number()
    .finite()
    .transform((v) => Math.min(max, Math.max(min, v)));

const EnactDirectiveSchema = z.object({
  type: z.literal("enact_directive"),
  title: shortText(3, 120),
  description: shortText(5, 400),
  scope: shortText(2, 40).default("all"),
  payrollModifierPercent: clampRange(-50, 150).default(0),
  revenueModifierPercent: clampRange(-60, 150).default(0),
  expensesModifierPercent: clampRange(-60, 150).default(0),
  monthlyReputationDelta: clampRange(-5, 5).default(0),
  durationMonths: z.number().int().min(1).max(120).nullable().optional(),
});

const RevokeDirectiveSchema = z.object({
  type: z.literal("revoke_directive"),
  directiveId: shortText(2, 80),
});

const AddRecurringFlowSchema = z.object({
  type: z.literal("add_recurring_flow"),
  title: shortText(3, 120),
  description: shortText(4, 360),
  category: shortText(2, 60).default("Contrato Recorrente"),
  monthlyAmountUsd: clampRange(-25e9, 25e9).refine((v) => Math.round(v) !== 0),
  account: z.enum(["group", "personal"]).default("group"),
  divisionId: shortText(2, 40).optional(),
  durationMonths: z.number().int().min(1).max(120).nullable().optional(),
});

const CancelRecurringFlowSchema = z.object({
  type: z.literal("cancel_recurring_flow"),
  flowId: shortText(2, 80),
});

const CreateAssetSchema = z.object({
  type: z.literal("create_asset"),
  name: shortText(2, 90),
  symbol: shortText(2, 12).optional(),
  sector: shortText(2, 80),
  country: shortText(2, 60).default("Brazil"),
  startupCostUsd: clampRange(0, 50e9).default(0),
  initialValuationUsd: clampRange(1_000_000, 100e9),
  notes: shortText(3, 300).optional(),
});

const UpdateAssetSchema = z.object({
  type: z.literal("update_asset"),
  assetNameOrId: shortText(2, 100),
  newName: shortText(2, 90).optional(),
  newMarketCapUsd: clampRange(1_000_000, 50e12).optional(),
  newNotes: shortText(2, 300).optional(),
  closeAsset: z.boolean().optional(),
  closeProceedsUsd: clampRange(0, 50e12).optional(),
});

const RecordFactSchema = z.object({
  type: z.literal("record_fact"),
  category: z.enum(WORLD_FACT_CATEGORIES).default("marco"),
  title: shortText(3, 120),
  detail: shortText(5, 420),
  pinned: z.boolean().default(false),
});

const RemoveFactSchema = z.object({
  type: z.literal("remove_fact"),
  factId: shortText(2, 80),
});

const AdjustRelationshipSchema = z.object({
  type: z.literal("adjust_relationship"),
  sofiaMoodDelta: clampRange(-20, 20).default(0),
  axionLoyaltyDelta: clampRange(-20, 20).default(0),
  boardConfidenceDelta: clampRange(-20, 20).default(0),
});

const GameActionSchema = z.discriminatedUnion("type", [
  StartProjectSchema,
  CancelProjectSchema,
  SetDivisionCeoSchema,
  SetDivisionHqSchema,
  PersonalActivitySchema,
  PersonalPurchaseSchema,
  EnactDirectiveSchema,
  RevokeDirectiveSchema,
  AddRecurringFlowSchema,
  CancelRecurringFlowSchema,
  CreateAssetSchema,
  UpdateAssetSchema,
  RecordFactSchema,
  RemoveFactSchema,
  AdjustRelationshipSchema,
]);

export type GameAction = z.infer<typeof GameActionSchema>;

/** Validates each action independently so one malformed item never drops the valid ones. */
export function parseGameActions(raw: unknown): GameAction[] {
  if (!Array.isArray(raw)) return [];
  const out: GameAction[] = [];
  for (const item of raw.slice(0, 6)) {
    const parsed = GameActionSchema.safeParse(item);
    if (parsed.success) out.push(parsed.data);
  }
  return out;
}

export type DivisionDefaults = Record<
  string,
  { name: string; ceoName: string; ceoTitle: string; headquarters: string }
>;

export interface WorldTrigger {
  channel: "axion" | "sofia";
  text: string;
  consequence?: ConsequenceRequest | undefined;
}

export function createInitialPersonalLife(): PersonalLife {
  return {
    cashUsd: INITIAL_PERSONAL_CASH_USD,
    assets: [],
    activities: [],
    ledger: [],
    ideas: [],
  };
}

function uid(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.floor(Math.random() * 99999)}`;
}

function mergeDivisionOverride(
  prev: EmpireState,
  divisionId: string,
  patch: Partial<DivisionOverride>,
  defaults: DivisionDefaults,
): EmpireState | null {
  const base = prev.divisionOverrides[divisionId];
  const def = defaults[divisionId];
  if (!base && !def) return null;
  const next: DivisionOverride = {
    ceoName: base?.ceoName ?? def?.ceoName ?? "",
    ceoTitle: base?.ceoTitle ?? def?.ceoTitle ?? "CEO",
    headquarters: base?.headquarters ?? def?.headquarters ?? "",
    description: base?.description,
    ...patch,
  };
  return { ...prev, divisionOverrides: { ...prev.divisionOverrides, [divisionId]: next } };
}

export function startProject(
  prev: EmpireState,
  input: {
    title: string;
    description: string;
    kind: EmpireProject["kind"];
    location?: string | undefined;
    divisionId?: string | undefined;
    totalCostUsd: number;
    durationDays: number;
    onComplete: EmpireProject["onComplete"];
    requestedBy: string;
  },
): { state: EmpireState; note: string | null; error: string | null } {
  const active = prev.projects.filter((p) => p.status === "building");
  if (active.length >= MAX_ACTIVE_PROJECTS) {
    return { state: prev, note: null, error: "Limite de obras simultâneas atingido." };
  }
  const normalized = input.title.trim().toLowerCase();
  if (active.some((p) => p.title.trim().toLowerCase() === normalized)) {
    return { state: prev, note: null, error: `A obra "${input.title}" já está em andamento.` };
  }
  const durationDays = Math.max(1, Math.round(input.durationDays));
  const totalCostUsd = Math.round(input.totalCostUsd);
  const down = Math.round(totalCostUsd * PROJECT_DOWN_PAYMENT_RATIO);
  const blocked = creditBlockMessage(prev, down, input.title);
  if (blocked) return { state: prev, note: null, error: blocked };
  const project: EmpireProject = {
    id: uid("proj"),
    title: input.title.trim(),
    description: input.description.trim(),
    kind: input.kind,
    location: input.location,
    divisionId: input.divisionId,
    totalCostUsd,
    paidUsd: down,
    accruedUnpaidUsd: 0,
    durationDays,
    progressDays: 0,
    startedAt: { ...prev.calendar },
    expectedEnd: addSimDays(prev.calendar, durationDays),
    status: "building",
    requestedBy: input.requestedBy,
    onComplete: input.onComplete,
    lastMilestone: 0,
  };
  const tx = appendCashTransaction(prev, {
    title: `Entrada da obra: ${project.title}`,
    category: "Projetos & Obras",
    source: "project",
    amountUsd: -down,
    divisionOrAsset: project.location ?? project.title,
  });
  return {
    state: {
      ...prev,
      cashBalanceUsd: tx.cashBalanceUsd,
      ledger: tx.ledger,
      projects: [project, ...prev.projects].slice(0, 60),
    },
    note: `Obra iniciada: ${project.title} — ${formatUsdCompact(totalCostUsd)} em ${durationDays} dias (entrada de ${formatUsdCompact(down)} paga)`,
    error: null,
  };
}

function spendPersonal(
  prev: EmpireState,
  payFrom: "personal" | "group",
  title: string,
  priceUsd: number,
): { state: EmpireState; error: string | null } {
  const price = Math.round(priceUsd);
  if (price <= 0) return { state: prev, error: null };
  // Splurging while the company is in debt costs public image.
  const scandalRep =
    prev.cashBalanceUsd < 0 && price >= 10_000_000
      ? Math.max(0, prev.reputationScore - 2)
      : prev.reputationScore;
  if (payFrom === "personal") {
    if (prev.personal.cashUsd < price) {
      return {
        state: prev,
        error: `Saldo pessoal insuficiente para "${title}" (${formatUsdCompact(price)}).`,
      };
    }
    return {
      state: {
        ...prev,
        reputationScore: scandalRep,
        personal: appendPersonalTransaction(prev.personal, prev.calendar, title, -price),
      },
      error: null,
    };
  }
  const blocked = creditBlockMessage(prev, price, title);
  if (blocked) return { state: prev, error: blocked };
  const tx = appendCashTransaction(prev, {
    title,
    category: "Vida pessoal do fundador",
    source: "personal",
    amountUsd: -price,
  });
  return {
    state: {
      ...prev,
      reputationScore: scandalRep,
      cashBalanceUsd: tx.cashBalanceUsd,
      ledger: tx.ledger,
    },
    error: null,
  };
}

export function startPersonalActivity(
  prev: EmpireState,
  input: {
    title: string;
    description: string;
    category: PersonalCategory;
    priceUsd: number;
    durationDays: number;
    withSofia: boolean;
    payFrom: "personal" | "group";
  },
): { state: EmpireState; note: string | null; error: string | null } {
  const paid = spendPersonal(prev, input.payFrom, input.title, input.priceUsd);
  if (paid.error) return { state: prev, note: null, error: paid.error };
  const activity: PersonalActivity = {
    id: uid("act"),
    title: input.title.trim(),
    category: input.category,
    description: input.description.trim(),
    priceUsd: Math.round(input.priceUsd),
    durationDays: Math.max(1, Math.round(input.durationDays)),
    progressDays: 0,
    startedAt: { ...prev.calendar },
    status: "ongoing",
    payFrom: input.payFrom,
    withSofia: input.withSofia,
  };
  return {
    state: {
      ...paid.state,
      relationships: input.withSofia
        ? adjustRelationships(paid.state.relationships, { sofiaMood: 4 })
        : paid.state.relationships,
      personal: {
        ...paid.state.personal,
        activities: [activity, ...paid.state.personal.activities].slice(0, 60),
      },
    },
    note: `Programa marcado: ${activity.title} — ${formatUsdCompact(activity.priceUsd)}, ${activity.durationDays} dia(s)`,
    error: null,
  };
}

export function buyPersonalAsset(
  prev: EmpireState,
  input: {
    name: string;
    description: string;
    category: PersonalCategory;
    priceUsd: number;
    payFrom: "personal" | "group";
    imageUrl?: string | undefined;
  },
): { state: EmpireState; note: string | null; error: string | null } {
  const paid = spendPersonal(prev, input.payFrom, `Compra: ${input.name}`, input.priceUsd);
  if (paid.error) return { state: prev, note: null, error: paid.error };
  const asset: PersonalAsset = {
    id: uid("asset"),
    name: input.name.trim(),
    category: input.category,
    description: input.description.trim(),
    priceUsd: Math.round(input.priceUsd),
    acquiredAt: { ...prev.calendar },
    imageUrl: input.imageUrl,
  };
  return {
    state: {
      ...paid.state,
      personal: {
        ...paid.state.personal,
        assets: [asset, ...paid.state.personal.assets].slice(0, 200),
      },
    },
    note: `Comprado: ${asset.name} — ${formatUsdCompact(asset.priceUsd)}`,
    error: null,
  };
}

export function sellPersonalAsset(
  prev: EmpireState,
  assetId: string,
): { state: EmpireState; note: string | null; error: string | null } {
  const target = prev.personal.assets.find((a) => a.id === assetId);
  if (!target) return { state: prev, note: null, error: "Bem não encontrado." };
  const proceeds = Math.round(target.priceUsd * 0.78);
  const nextPersonal = appendPersonalTransaction(
    prev.personal,
    prev.calendar,
    `Venda pessoal: ${target.name}`,
    proceeds,
  );
  return {
    state: {
      ...prev,
      personal: {
        ...nextPersonal,
        assets: nextPersonal.assets.filter((a) => a.id !== assetId),
      },
    },
    note: `Vendido: ${target.name} (+${formatUsdCompact(proceeds)} no caixa pessoal)`,
    error: null,
  };
}

export function applyIdeaPurchase(
  prev: EmpireState,
  idea: PersonalIdea,
  payFrom: "personal" | "group",
): { state: EmpireState; note: string | null; error: string | null } {
  const isActivity = idea.category !== "compras" || idea.durationDays > 0;
  const result =
    idea.category === "compras" && idea.durationDays <= 0
      ? buyPersonalAsset(prev, {
          name: idea.title,
          description: idea.description,
          category: idea.category,
          priceUsd: idea.priceUsd,
          payFrom,
          imageUrl: idea.imageUrl,
        })
      : isActivity
        ? startPersonalActivity(prev, {
            title: idea.title,
            description: idea.description,
            category: idea.category,
            priceUsd: idea.priceUsd,
            durationDays: Math.max(1, idea.durationDays),
            withSofia: idea.withSofia,
            payFrom,
          })
        : { state: prev, note: null, error: "Ideia inválida." };
  if (result.error) return result;
  return {
    ...result,
    state: {
      ...result.state,
      personal: {
        ...result.state.personal,
        ideas: result.state.personal.ideas.filter((i) => i.id !== idea.id),
      },
    },
  };
}

export function transferGroupToPersonal(
  prev: EmpireState,
  amountUsd: number,
): { state: EmpireState; error: string | null } {
  const amount = Math.round(amountUsd);
  if (!Number.isFinite(amount) || amount <= 0) return { state: prev, error: "Valor inválido." };
  const blocked = creditBlockMessage(prev, amount, "Retirada de sócio para o caixa pessoal");
  if (blocked) return { state: prev, error: blocked };
  const scandalRep =
    prev.cashBalanceUsd < 0 ? Math.max(0, prev.reputationScore - 3) : prev.reputationScore;
  const tx = appendCashTransaction(prev, {
    title: "Retirada de sócio para o caixa pessoal do fundador",
    category: "Vida pessoal do fundador",
    source: "personal",
    amountUsd: -amount,
  });
  return {
    state: {
      ...prev,
      reputationScore: scandalRep,
      cashBalanceUsd: tx.cashBalanceUsd,
      ledger: tx.ledger,
      personal: appendPersonalTransaction(
        prev.personal,
        prev.calendar,
        "Retirada da Space Group",
        amount,
      ),
    },
    error: null,
  };
}

export interface ApplyActionsResult {
  state: EmpireState;
  notes: string[];
  errors: string[];
}

export function applyGameActions(
  prev: EmpireState,
  actions: GameAction[],
  ctx: { requestedBy: string; divisionDefaults: DivisionDefaults },
): ApplyActionsResult {
  let state = prev;
  const notes: string[] = [];
  const errors: string[] = [];

  for (const action of actions) {
    switch (action.type) {
      case "start_project": {
        const res = startProject(state, {
          title: action.title,
          description: action.description,
          kind: action.kind,
          location: action.location,
          divisionId: action.divisionId,
          totalCostUsd: action.totalCostUsd,
          durationDays: action.durationDays,
          onComplete: action.onComplete,
          requestedBy: ctx.requestedBy,
        });
        state = res.state;
        if (res.note) notes.push(res.note);
        if (res.error) errors.push(res.error);
        break;
      }
      case "cancel_project": {
        const target = state.projects.find(
          (p) => p.id === action.projectId && p.status === "building",
        );
        if (!target) {
          errors.push("Obra para cancelar não encontrada.");
          break;
        }
        state = {
          ...state,
          reputationScore: Math.max(0, state.reputationScore - 3),
          projects: state.projects.map((p) =>
            p.id === target.id ? { ...p, status: "cancelled" as const } : p,
          ),
        };
        notes.push(
          `Obra cancelada: ${target.title} — ${formatUsdCompact(target.paidUsd)} já pagos foram perdidos (−3 reputação)`,
        );
        break;
      }
      case "set_division_ceo": {
        const merged = mergeDivisionOverride(
          state,
          action.divisionId,
          { ceoName: action.ceoName, ...(action.ceoTitle ? { ceoTitle: action.ceoTitle } : {}) },
          ctx.divisionDefaults,
        );
        if (!merged) {
          errors.push(`Divisão desconhecida: ${action.divisionId}`);
          break;
        }
        state = merged;
        notes.push(
          `Novo CEO em ${ctx.divisionDefaults[action.divisionId]?.name ?? action.divisionId}: ${action.ceoName}`,
        );
        break;
      }
      case "set_division_hq": {
        const merged = mergeDivisionOverride(
          state,
          action.divisionId,
          { headquarters: action.headquarters },
          ctx.divisionDefaults,
        );
        if (!merged) {
          errors.push(`Divisão desconhecida: ${action.divisionId}`);
          break;
        }
        state = merged;
        notes.push(
          `Sede de ${ctx.divisionDefaults[action.divisionId]?.name ?? action.divisionId} agora é ${action.headquarters}`,
        );
        break;
      }
      case "personal_activity": {
        const res = startPersonalActivity(state, action);
        state = res.state;
        if (res.note) notes.push(res.note);
        if (res.error) errors.push(res.error);
        break;
      }
      case "personal_purchase": {
        const res = buyPersonalAsset(state, action);
        state = res.state;
        if (res.note) notes.push(res.note);
        if (res.error) errors.push(res.error);
        break;
      }
      case "enact_directive": {
        const scope =
          action.scope === "all" || ctx.divisionDefaults[action.scope] ? action.scope : "all";
        const dir: ActiveDirective = {
          id: uid("dir"),
          title: action.title,
          description: action.description,
          scope,
          payrollModifierPercent: Math.round(action.payrollModifierPercent),
          revenueModifierPercent: Math.round(action.revenueModifierPercent),
          expensesModifierPercent: Math.round(action.expensesModifierPercent),
          monthlyReputationDelta: Math.round(action.monthlyReputationDelta * 10) / 10,
          createdBy: ctx.requestedBy,
          startedAt: { ...state.calendar },
          remainingMonths: action.durationMonths ?? null,
          active: true,
        };
        state = { ...state, directives: [dir, ...state.directives].slice(0, 40) };
        const mods = [
          dir.payrollModifierPercent !== 0
            ? `folha ${dir.payrollModifierPercent > 0 ? "+" : ""}${dir.payrollModifierPercent}%`
            : null,
          dir.revenueModifierPercent !== 0
            ? `receita ${dir.revenueModifierPercent > 0 ? "+" : ""}${dir.revenueModifierPercent}%`
            : null,
          dir.expensesModifierPercent !== 0
            ? `custos ${dir.expensesModifierPercent > 0 ? "+" : ""}${dir.expensesModifierPercent}%`
            : null,
        ].filter(Boolean);
        notes.push(
          `Diretriz em vigor: ${dir.title}${mods.length > 0 ? ` (${mods.join(", ")})` : ""}`,
        );
        break;
      }
      case "revoke_directive": {
        const target = state.directives.find((d) => d.id === action.directiveId && d.active);
        if (!target) {
          errors.push("Diretriz para revogar não encontrada.");
          break;
        }
        state = {
          ...state,
          directives: state.directives.map((d) =>
            d.id === target.id ? { ...d, active: false } : d,
          ),
        };
        notes.push(`Diretriz revogada: ${target.title}`);
        break;
      }
      case "add_recurring_flow": {
        const flow: RecurringCashflow = {
          id: uid("flow"),
          title: action.title,
          description: action.description,
          category: action.category,
          monthlyAmountUsd: Math.round(action.monthlyAmountUsd),
          account: action.account,
          divisionId: action.divisionId,
          remainingMonths: action.durationMonths ?? null,
          createdBy: ctx.requestedBy,
          startedAt: { ...state.calendar },
          active: true,
        };
        state = { ...state, recurringFlows: [flow, ...state.recurringFlows].slice(0, 40) };
        notes.push(
          `Contrato mensal ativo: ${flow.title} (${flow.monthlyAmountUsd >= 0 ? "+" : ""}${formatUsdCompact(flow.monthlyAmountUsd)}/mês)`,
        );
        break;
      }
      case "cancel_recurring_flow": {
        const target = state.recurringFlows.find((f) => f.id === action.flowId && f.active);
        if (!target) {
          errors.push("Contrato recorrente para cancelar não encontrado.");
          break;
        }
        state = {
          ...state,
          recurringFlows: state.recurringFlows.map((f) =>
            f.id === target.id ? { ...f, active: false } : f,
          ),
        };
        notes.push(`Contrato mensal encerrado: ${target.title}`);
        break;
      }
      case "create_asset": {
        const cost = Math.round(action.startupCostUsd);
        const blocked = creditBlockMessage(state, cost, `Criar ${action.name}`);
        if (blocked) {
          errors.push(blocked);
          break;
        }
        const already = state.acquisitions.some(
          (a) => a.name.toLowerCase() === action.name.toLowerCase(),
        );
        if (already) {
          errors.push(`Já existe um ativo chamado "${action.name}" na Space Group.`);
          break;
        }
        const tx =
          cost > 0
            ? appendCashTransaction(state, {
                title: `Capital inicial: ${action.name}`,
                category: "Nova Marca/Empresa",
                source: "asset-launch",
                amountUsd: -cost,
                divisionOrAsset: action.sector,
              })
            : { cashBalanceUsd: state.cashBalanceUsd, ledger: state.ledger };
        const cleanSym = (
          action.symbol ||
          action.name
            .replace(/[^a-zA-Z0-9]/g, "")
            .toUpperCase()
            .slice(0, 6) ||
          "SPC"
        ).toUpperCase();
        const newAsset: AcquiredCompany = {
          id: uid("brand"),
          name: action.name,
          symbol: cleanSym,
          country: action.country,
          sector: action.sector,
          marketCapUsd: Math.round(action.initialValuationUsd),
          priceUsd: null,
          ownershipPercent: 100,
          acquiredAt: new Date().toISOString(),
          paidValuationUsd: cost > 0 ? cost : Math.round(action.initialValuationUsd),
          isPrivate: true,
          isProprietaryBrand: true,
          category: "own-brand",
          notes: action.notes ?? `Criada sob ordem executiva via ${ctx.requestedBy}.`,
          source: "proprietary-brand",
          originalGlobalRank: null,
        };
        state = {
          ...state,
          cashBalanceUsd: tx.cashBalanceUsd,
          ledger: tx.ledger,
          acquisitions: [...state.acquisitions, newAsset],
          lastValuation: null,
        };
        notes.push(
          `Nova empresa criada: ${newAsset.name} (${formatUsdCompact(newAsset.marketCapUsd)}${cost > 0 ? `, investimento inicial -${formatUsdCompact(cost)}` : ""})`,
        );
        break;
      }
      case "update_asset": {
        const needle = action.assetNameOrId.toLowerCase();
        const idx = state.acquisitions.findIndex(
          (a) =>
            a.id.toLowerCase() === needle ||
            a.name.toLowerCase() === needle ||
            a.symbol.toLowerCase() === needle,
        );
        if (idx < 0) {
          errors.push(`Ativo "${action.assetNameOrId}" não encontrado no portfólio.`);
          break;
        }
        const existing = state.acquisitions[idx]!;
        if (action.closeAsset) {
          const proceeds = Math.round(action.closeProceedsUsd ?? 0);
          const tx =
            proceeds > 0
              ? appendCashTransaction(state, {
                  title: `Encerramento/venda: ${existing.name}`,
                  category: "Desinvestimento",
                  source: "divestment",
                  amountUsd: proceeds,
                  divisionOrAsset: existing.sector,
                })
              : { cashBalanceUsd: state.cashBalanceUsd, ledger: state.ledger };
          state = {
            ...state,
            cashBalanceUsd: tx.cashBalanceUsd,
            ledger: tx.ledger,
            acquisitions: state.acquisitions.filter((_, i) => i !== idx),
            lastValuation: null,
          };
          notes.push(
            `Ativo encerrado/removido: ${existing.name}${proceeds > 0 ? ` (+${formatUsdCompact(proceeds)})` : ""}`,
          );
        } else {
          const updated: AcquiredCompany = {
            ...existing,
            name: action.newName ?? existing.name,
            marketCapUsd:
              action.newMarketCapUsd !== undefined
                ? Math.round(action.newMarketCapUsd)
                : existing.marketCapUsd,
            notes: action.newNotes ?? existing.notes,
          };
          const nextAcqs = [...state.acquisitions];
          nextAcqs[idx] = updated;
          state = { ...state, acquisitions: nextAcqs, lastValuation: null };
          notes.push(`Ativo atualizado: ${updated.name}`);
        }
        break;
      }
      case "record_fact": {
        const dup = state.worldFacts.some(
          (f) => f.title.toLowerCase() === action.title.toLowerCase(),
        );
        if (dup) break;
        const fact: WorldFact = {
          id: uid("fact"),
          category: action.category,
          title: action.title,
          detail: action.detail,
          createdBy: ctx.requestedBy,
          simDate: { ...state.calendar },
          pinned: action.pinned,
        };
        state = { ...state, worldFacts: [fact, ...state.worldFacts].slice(0, 50) };
        notes.push(`Memória registrada: ${fact.title}`);
        break;
      }
      case "remove_fact": {
        const exists = state.worldFacts.some((f) => f.id === action.factId);
        if (!exists) break;
        state = {
          ...state,
          worldFacts: state.worldFacts.filter((f) => f.id !== action.factId),
        };
        notes.push("Fato removido da memória do mundo.");
        break;
      }
      case "adjust_relationship": {
        state = {
          ...state,
          relationships: adjustRelationships(state.relationships, {
            sofiaMood: action.sofiaMoodDelta,
            axionLoyalty: action.axionLoyaltyDelta,
            boardConfidence: action.boardConfidenceDelta,
          }),
        };
        break;
      }
    }
  }

  return { state, notes, errors };
}

function applyProjectCompletion(
  state: EmpireState,
  project: EmpireProject,
  defaults: DivisionDefaults,
): EmpireState {
  const place = project.location?.trim() || project.title;
  if (project.onComplete === "set_group_hq") {
    return { ...state, core: { ...state.core, headquarters: place } };
  }
  if (project.onComplete === "set_division_hq" && project.divisionId) {
    return (
      mergeDivisionOverride(state, project.divisionId, { headquarters: place }, defaults) ?? state
    );
  }
  return state;
}

export interface TickResult {
  state: EmpireState;
  triggers: WorldTrigger[];
}

/** Advances every running project and personal activity by exactly one simulated day. */
export function tickWorldDay(prev: EmpireState, defaults: DivisionDefaults): TickResult {
  let state = prev;
  const triggers: WorldTrigger[] = [];
  const cashWasPositive = prev.cashBalanceUsd >= 0;

  const nextProjects: EmpireProject[] = [];
  for (const project of state.projects) {
    if (project.status !== "building") {
      nextProjects.push(project);
      continue;
    }
    const remainingToAccrue = project.totalCostUsd - project.paidUsd - project.accruedUnpaidUsd;
    const dailyCost = Math.max(
      0,
      Math.min(
        remainingToAccrue,
        (project.totalCostUsd * (1 - PROJECT_DOWN_PAYMENT_RATIO)) / project.durationDays,
      ),
    );
    const progressDays = project.progressDays + 1;
    const done = progressDays >= project.durationDays;
    let accrued = project.accruedUnpaidUsd + dailyCost;
    let paid = project.paidUsd;

    const flush = done || progressDays % PROJECT_INSTALLMENT_EVERY_DAYS === 0;
    if (flush) {
      const due = done
        ? project.totalCostUsd - paid
        : Math.min(accrued, project.totalCostUsd - paid);
      const payment = Math.round(Math.max(0, due));
      if (payment > 0) {
        const tx = appendCashTransaction(state, {
          title: done
            ? `Obra concluída — parcela final: ${project.title}`
            : `Parcela da obra: ${project.title}`,
          category: "Projetos & Obras",
          source: "project",
          amountUsd: -payment,
          divisionOrAsset: project.location ?? project.title,
        });
        state = { ...state, cashBalanceUsd: tx.cashBalanceUsd, ledger: tx.ledger };
        paid += payment;
      }
      accrued = 0;
    }

    const pct = Math.floor((progressDays / project.durationDays) * 100);
    let lastMilestone = project.lastMilestone;
    const crossed = [25, 50, 75].find((m) => pct >= m && lastMilestone < m);
    if (crossed && !done) {
      lastMilestone = crossed;
    }

    const updated: EmpireProject = {
      ...project,
      progressDays,
      paidUsd: paid,
      accruedUnpaidUsd: accrued,
      lastMilestone: done ? 100 : lastMilestone,
      status: done ? "done" : "building",
      completedAt: done ? { ...state.calendar } : undefined,
    };
    if (done) {
      state = applyProjectCompletion(state, updated, defaults);
      if (
        project.kind === "sede" ||
        project.kind === "construcao" ||
        project.kind === "tecnologia"
      ) {
        state = {
          ...state,
          reputationScore: Math.min(100, state.reputationScore + 2),
          eventImpactPercent: Number(Math.min(45, state.eventImpactPercent + 0.3).toFixed(1)),
          lastValuation: null,
        };
      }
      triggers.push({
        consequence: {
          kind: "project_done",
          title: `Obra concluída: ${project.title}`,
          details: `${project.title} (${project.description}) foi concluída por ${formatUsdCompact(project.totalCostUsd)}${project.location ? ` em ${project.location}` : ""}. Efeitos já aplicados pelo sistema: +2 de reputação, +0,3% de valuation e custo de manutenção mensal.`,
        },
        channel: "axion",
        text: `A obra "${project.title}" ACABOU de ser concluída em ${formatSimDate(state.calendar)}${
          project.onComplete !== "none"
            ? ` e a nova sede em ${project.location ?? project.title} já está valendo`
            : ""
        }.`,
      });
    }
    nextProjects.push(updated);
  }
  state = { ...state, projects: nextProjects };

  const nextActivities: PersonalActivity[] = [];
  for (const act of state.personal.activities) {
    if (act.status !== "ongoing") {
      nextActivities.push(act);
      continue;
    }
    const progressDays = act.progressDays + 1;
    const done = progressDays >= act.durationDays;
    if (done && act.withSofia) {
      triggers.push({
        channel: "sofia",
        text: `O programa pessoal "${act.title}" (${act.description}) acabou de terminar, e você viveu isso junto com o fundador.`,
      });
    }
    nextActivities.push({ ...act, progressDays, status: done ? "done" : "ongoing" });
  }
  state = { ...state, personal: { ...state.personal, activities: nextActivities } };

  if (cashWasPositive && state.cashBalanceUsd < 0) {
    triggers.push({
      channel: "sofia",
      text: `O caixa da Space Group acabou de ficar NEGATIVO (${formatUsdCompact(state.cashBalanceUsd)}) por causa dos pagamentos das obras.`,
    });
  }

  return { state, triggers };
}

export function buildLifeContext(
  state: Pick<
    EmpireState,
    | "projects"
    | "personal"
    | "finance"
    | "cashBalanceUsd"
    | "pendingConsequences"
    | "directives"
    | "recurringFlows"
    | "worldFacts"
    | "relationships"
  >,
): string {
  const building = state.projects.filter((p) => p.status === "building");
  const doneRecent = state.projects.filter((p) => p.status === "done").slice(0, 4);
  const lines: string[] = [];
  lines.push("SAÚDE FINANCEIRA DA SPACE GROUP:");
  lines.push(buildFinanceSummary(state));
  lines.push("");
  lines.push(buildPrimitivesPromptContext(state));
  if (state.pendingConsequences.length > 0) {
    lines.push("Desdobramentos já agendados no futuro:");
    for (const p of state.pendingConsequences.slice(0, 5)) {
      lines.push(`- ${formatSimDate(p.dueDate)}: ${p.description}`);
    }
  }
  lines.push("");
  lines.push("OBRAS E PROJETOS EM ANDAMENTO (IDs reais para cancelar):");
  if (building.length === 0) lines.push("- Nenhum.");
  for (const p of building) {
    lines.push(
      `- id=${p.id} | ${p.title} | ${Math.floor((p.progressDays / p.durationDays) * 100)}% (${p.progressDays}/${p.durationDays} dias) | custo ${formatUsdCompact(p.totalCostUsd)} | previsão ${formatSimDate(p.expectedEnd)}${p.location ? ` | local: ${p.location}` : ""}`,
    );
  }
  if (doneRecent.length > 0) {
    lines.push("Projetos concluídos recentemente:");
    for (const p of doneRecent) lines.push(`- ${p.title}${p.location ? ` (${p.location})` : ""}`);
  }
  const p = state.personal;
  lines.push("");
  lines.push(`VIDA PESSOAL DO FUNDADOR — caixa pessoal: ${formatUsdCompact(p.cashUsd)}`);
  const ongoing = p.activities.filter((a) => a.status === "ongoing");
  if (ongoing.length > 0) {
    lines.push("Programas em andamento:");
    for (const a of ongoing) {
      lines.push(
        `- ${a.title} (${a.progressDays}/${a.durationDays} dias${a.withSofia ? ", com a Sofia" : ""})`,
      );
    }
  }
  if (p.assets.length > 0) {
    lines.push(
      `Bens pessoais recentes: ${p.assets
        .slice(0, 6)
        .map((a) => a.name)
        .join(", ")}`,
    );
  }
  return lines.join("\n").slice(0, 6200);
}

const PROJECT_UPKEEP_MONTHLY_RATIO = 0.0025;
const PERSONAL_ASSET_UPKEEP_MONTHLY_RATIO = 0.004;

/** Every finished building and every personal asset keeps costing money each month. */
export function applyMonthlyUpkeep(prev: EmpireState): EmpireState {
  let state = prev;
  const buildingsCost = Math.round(
    state.projects
      .filter(
        (p) =>
          p.status === "done" &&
          (p.kind === "sede" || p.kind === "construcao" || p.kind === "tecnologia"),
      )
      .reduce((sum, p) => sum + p.totalCostUsd * PROJECT_UPKEEP_MONTHLY_RATIO, 0),
  );
  if (buildingsCost > 0) {
    const tx = appendCashTransaction(state, {
      title: "Manutenção mensal das instalações e obras entregues",
      category: "Projetos & Obras",
      source: "project",
      amountUsd: -buildingsCost,
    });
    state = { ...state, cashBalanceUsd: tx.cashBalanceUsd, ledger: tx.ledger };
  }
  const personalCost = Math.round(
    state.personal.assets.reduce(
      (sum, a) => sum + a.priceUsd * PERSONAL_ASSET_UPKEEP_MONTHLY_RATIO,
      0,
    ),
  );
  if (personalCost > 0) {
    state = {
      ...state,
      personal: appendPersonalTransaction(
        state.personal,
        state.calendar,
        "Manutenção do patrimônio pessoal (seguro, tripulação, hangar, condomínio)",
        -personalCost,
      ),
    };
  }
  return state;
}
