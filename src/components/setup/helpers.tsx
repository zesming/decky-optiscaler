import { DialogButton, Field, Focusable, PanelSection, PanelSectionRow } from "@decky/ui";
import type { ReactNode } from "react";
import { FaCheck } from "react-icons/fa";
import { liveStatusMessage } from "../../liveControl";
import type { AutoPlan, LiveStatus, PlannedReframework, Recommendation } from "../../types";
import { stripWikiMarkup } from "../../utils/format";
import { Mono, Notice, Pill } from "../Common";

/** Shared badge & status colors aligned with Common.tsx semantic tones. */
export const BADGE_COLORS = {
  success: "#2f6b3f",
  warn: "#8a5a2b",
  info: "#3a6ea5",
  dangerText: "#e05c5c",
} as const;

/** The numbered circle before a step, or a tick once it is done. */
export function Mark({ n, done }: Readonly<{ n?: number; done?: boolean }>) {
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        width: "22px",
        height: "22px",
        borderRadius: "50%",
        marginRight: "9px",
        flexShrink: 0,
        fontSize: "11px",
        fontWeight: 700,
        background: done ? BADGE_COLORS.success : "transparent",
        border: done ? "none" : "1.5px solid rgba(255,255,255,0.3)",
        color: done ? "#fff" : "rgba(255,255,255,0.65)",
      }}
    >
      {done ? <FaCheck size={11} /> : n}
    </span>
  );
}

export function StepLabel({
  n,
  done,
  children,
}: Readonly<{
  n?: number;
  done?: boolean;
  children: ReactNode;
}>) {
  return (
    <span style={{ display: "flex", alignItems: "center", minWidth: 0 }}>
      <Mark n={n} done={done} />
      <span style={{ minWidth: 0 }}>{children}</span>
    </span>
  );
}

/**
 * Why live control is not answering, in the same cases the live panel
 * separates — each has a different fix.
 */
export function liveReason(live: LiveStatus | null) {
  const state = liveStatusMessage(live);
  return `${state.title}. ${state.detail}`;
}

/** What the wiki asks to be written, as one readable line. */
export function settingsSummary(plan: AutoPlan) {
  return plan.settings.map((item) => `${item.key}=${item.value}`).join(", ");
}

/**
 * The REFramework step, said in one line.
 */
export function reframeworkSummary(ref: PlannedReframework) {
  const build =
    ref.variant === "pd-upscaler"
      ? "the pd-upscaler build for this game"
      : "praydog's nightly build";
  if (ref.automatic) return `Downloads ${build} and puts ${ref.dll} next to the executable.`;
  const why = ref.reason ?? "it cannot be downloaded from here";
  return `${why.charAt(0).toUpperCase()}${why.slice(1)} — get ${build} from ${ref.page}, and put ${ref.dll} next to the executable yourself.`;
}

/**
 * Why there is no plan: the list could not be downloaded, or this game is not
 * on it.
 */
export function WikiTrouble({
  recommendation,
  busy,
  onRetry,
}: Readonly<{
  recommendation: Recommendation | null;
  busy: boolean;
  onRetry: () => void;
}>) {
  const unreachable = recommendation !== null && !recommendation.list_available;
  if (!unreachable) {
    return (
      <Notice tone="warn" title="No wiki entry matched this game">
        OptiScaler still works with most DLSS, FSR 2+ and XeSS games. Set it up by hand —{" "}
        <Mono>dxgi.dll</Mono> is the usual choice — or find this game in the wiki list
        yourself.
      </Notice>
    );
  }
  return (
    <>
      <Notice tone="error" title="The compatibility list could not be downloaded">
        This is not the same as your game being missing from it — nothing could be checked at
        all.{" "}
        {recommendation?.list_meta?.error ? (
          <Mono>{recommendation.list_meta.error}</Mono>
        ) : (
          "The wiki could not be reached."
        )}{" "}
        Check the Deck's network connection, then try again. Setting the game up by hand works
        either way.
      </Notice>
      <Focusable style={{ display: "flex", marginTop: "6px" }}>
        <DialogButton
          disabled={busy}
          onClick={onRetry}
          onOKActionDescription="Download the compatibility list again"
          style={{ flexGrow: 1 }}
        >
          {busy ? "Trying…" : "Try again"}
        </DialogButton>
      </Focusable>
    </>
  );
}

/**
 * Deduplicate and combine `recommendation.notes` and `recommendation.detail.Notes`
 * into a single cleaned wiki notes string.
 */
export function mergedWikiNotes(recommendation: Recommendation | null): string | null {
  const parts: string[] = [];
  for (const raw of [recommendation?.notes, recommendation?.detail?.Notes]) {
    if (!raw) continue;
    const trimmed = raw.trim();
    if (!trimmed || trimmed === "-") continue;
    const cleaned = stripWikiMarkup(trimmed);
    if (!cleaned || cleaned === "-") continue;
    const lower = cleaned.toLowerCase();
    if (parts.some((existing) => existing.toLowerCase().includes(lower))) continue;
    const supersededIndex = parts.findIndex((existing) => lower.includes(existing.toLowerCase()));
    if (supersededIndex >= 0) {
      parts[supersededIndex] = cleaned;
    } else {
      parts.push(cleaned);
    }
  }
  return parts.length > 0 ? parts.join("\n\n") : null;
}

/**
 * Filter out autoplan warnings that merely repeat checklist items already shown
 * on the Setup screen (REFramework, PDPerfPlugin.dll, Known Issues), while
 * keeping standalone warnings such as "❌ not working".
 */
function filterRedundantWarnings(
  plan: AutoPlan,
  hasKnownIssues: boolean,
): string[] {
  const raw = plan.warnings ?? [];
  const pluginLower = plan.reframework?.plugin?.toLowerCase() ?? null;
  const dllLower = plan.reframework?.dll?.toLowerCase() ?? null;
  return raw.filter((warning) => {
    const cleaned = stripWikiMarkup(warning).toLowerCase();
    if (!cleaned) return false;
    if (plan.reframework && (
      cleaned.includes("needs reframework") ||
      (dllLower && cleaned.includes(dllLower) && cleaned.includes("reframework"))
    )) {
      return false;
    }
    if (pluginLower && cleaned.includes(pluginLower)) {
      return false;
    }
    if (hasKnownIssues && (
      cleaned.includes("known issues on the wiki") ||
      cleaned.includes("read them on the setup tab")
    )) {
      return false;
    }
    return true;
  });
}

export function PlanRequirements({
  plan,
  recommendation,
  installed,
}: Readonly<{
  plan: AutoPlan;
  recommendation: Recommendation | null;
  installed: boolean;
}>) {
  const knownIssuesRaw = recommendation?.detail?.["Known Issues"];
  const knownIssues =
    knownIssuesRaw && knownIssuesRaw.trim() !== "-" ? stripWikiMarkup(knownIssuesRaw) : null;
  const hasKnownIssues = Boolean(knownIssues && knownIssues !== "-");
  const wikiNotes = mergedWikiNotes(recommendation);
  const warnings = filterRedundantWarnings(plan, hasKnownIssues);
  const unresolved = plan.unresolved ?? [];
  const steps = plan.manual_steps ?? [];
  // When not yet installed, PreInstallChecklist already renders the blocked
  // error notice at the top of the page. Keep it here when installed.
  const showRuntimeBlocked =
    installed && Boolean(plan.runtime_supported === false || plan.blocked_reason);

  if (
    !wikiNotes &&
    !hasKnownIssues &&
    warnings.length === 0 &&
    unresolved.length === 0 &&
    steps.length === 0 &&
    !showRuntimeBlocked &&
    !plan.required_version &&
    !plan.required_target
  ) {
    return null;
  }

  return (
    <PanelSection title="Requirements and notes">
      {plan.required_version || plan.required_target ? (
        <PanelSectionRow>
          <Notice tone="info" title="Runtime requirement">
            {plan.required_version
              ? `OptiScaler ${plan.required_version} or newer`
              : "A supported OptiScaler runtime"}
            {plan.required_target ? ` · required game folder: ${plan.required_target}` : ""}
          </Notice>
        </PanelSectionRow>
      ) : null}
      {showRuntimeBlocked ? (
        <PanelSectionRow>
          <Notice tone="error" title="Automatic setup is blocked">
            {plan.blocked_reason ?? "The bundled runtime does not meet this game's requirement."}
          </Notice>
        </PanelSectionRow>
      ) : null}
      {steps.map((step, index) => (
        <PanelSectionRow key={`manual-${index}`}>
          <Notice tone="warn" title={index === 0 ? "Required manual steps" : undefined}>
            {stripWikiMarkup(step)}
          </Notice>
        </PanelSectionRow>
      ))}
      {wikiNotes ? (
        <PanelSectionRow>
          <Notice tone="info" title="Wiki notes">
            {wikiNotes}
          </Notice>
        </PanelSectionRow>
      ) : null}
      {hasKnownIssues && knownIssues ? (
        <PanelSectionRow>
          <Notice tone="warn" title="Known issues">
            {knownIssues}
          </Notice>
        </PanelSectionRow>
      ) : null}
      {warnings.map((warning, index) => (
        <PanelSectionRow key={`warning-${index}`}>
          <Notice tone="warn" title="Setup warning">
            {stripWikiMarkup(warning)}
          </Notice>
        </PanelSectionRow>
      ))}
      {unresolved.map((item, index) => (
        <PanelSectionRow key={`unresolved-${index}`}>
          <Notice tone="warn" title="Manual setting needed">
            {stripWikiMarkup(item.text)}
            {item.source ? ` · ${stripWikiMarkup(item.source)}` : ""}
          </Notice>
        </PanelSectionRow>
      ))}
    </PanelSection>
  );
}

/**
 * The one file in this whole flow that cannot be automatic (e.g. PureDark's
 * UpscalerBasePlugin on Nexus Mods behind a login). Rendered as a single
 * unified warning row when missing, or a ticked step row when present.
 */
/* The prop is `wanted`, not `ref`: React reserves `ref` on JSX props. */
export function PluginStep({
  wanted,
  present,
}: Readonly<{ wanted: PlannedReframework; present: boolean }>) {
  if (!wanted.plugin) return null;
  if (!present) {
    return (
      <PanelSectionRow>
        <Notice
          tone="warn"
          title={
            <StepLabel>
              Add <Mono>{wanted.plugin}</Mono> yourself
            </StepLabel>
          }
        >
          This game will not upscale yet: <Mono>{wanted.plugin}</Mono> has to be next to the
          executable before OptiScaler can do anything, and {wanted.plugin_name} is on Nexus Mods
          behind a login so nothing here can download it. Get it from{" "}
          <Mono>{wanted.plugin_url}</Mono> and put <Mono>{wanted.plugin}</Mono> in the game folder.
          Until then the panel will connect and report normally while nothing on screen changes.
        </Notice>
      </PanelSectionRow>
    );
  }
  return (
    <PanelSectionRow>
      <Field
        label={
          <StepLabel done>
            <Mono>{wanted.plugin}</Mono> is there
          </StepLabel>
        }
        description={`From ${wanted.plugin_name}. Nothing else to do for this step.`}
        bottomSeparator="standard"
        childrenLayout="inline"
        childrenContainerWidth="min"
        focusable
      >
        <Pill color={BADGE_COLORS.success}>done</Pill>
      </Field>
    </PanelSectionRow>
  );
}

/**
 * What the plan will do to the overlay's shortcut key, said out loud.
 */
export function HotkeyNote({ plan }: Readonly<{ plan: AutoPlan }>) {
  const hotkey = plan.hotkey;
  if (!hotkey) return null;
  return (
    <PanelSectionRow>
      <Notice tone="info" title="The overlay opens on a different key">
        This entry asks for OptiScaler's overlay to move to{" "}
        <Mono>{hotkey.name ?? hotkey.value}</Mono>
        {plan.reframework ? ", because REFramework's overlay uses Insert too" : ""}. Press{" "}
        <Mono>{hotkey.name ?? hotkey.value}</Mono> in game, not Insert.
      </Notice>
    </PanelSectionRow>
  );
}

export function FoldRows({
  installed,
  logSummary,
  logPill,
  onManual,
  onLogs,
}: Readonly<{
  installed: boolean;
  logSummary: string;
  logPill: ReactNode;
  onManual: () => void;
  onLogs: () => void;
}>) {
  return (
    <PanelSection>
      <PanelSectionRow>
        <Field
          label="Manual setup"
          description="File name, folder, OptiPatcher, FSR 4 files, launch options."
          onClick={onManual}
          onActivate={onManual}
          focusable
          bottomSeparator="standard"
          childrenLayout="inline"
          childrenContainerWidth="min"
        >
          <span style={{ opacity: 0.5 }}>›</span>
        </Field>
      </PanelSectionRow>
      <PanelSectionRow>
        <Field
          label="Logs"
          description={
            installed
              ? logSummary
              : "What OptiScaler loaded, the GPU it found, and any errors."
          }
          onClick={onLogs}
          onActivate={onLogs}
          focusable
          bottomSeparator="standard"
          childrenLayout="inline"
          childrenContainerWidth="min"
        >
          {installed ? logPill : <Pill>no log yet</Pill>}
        </Field>
      </PanelSectionRow>
    </PanelSection>
  );
}
