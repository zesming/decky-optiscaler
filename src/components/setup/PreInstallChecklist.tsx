import {
  DialogButton,
  Field,
  Focusable,
  PanelSection,
  PanelSectionRow,
  ToggleField,
} from "@decky/ui";
import type { ReactNode } from "react";
import type { AutoPlan, GameDetail, PlannedReframework, Recommendation } from "../../types";
import { shortenPath } from "../../utils/format";
import { Mono, Notice, Pill } from "../Common";
import {
  BADGE_COLORS,
  FoldRows,
  HotkeyNote,
  PlanRequirements,
  PluginStep,
  StepLabel,
  WikiTrouble,
  reframeworkSummary,
  settingsSummary,
} from "./helpers";

interface PreInstallChecklistProps {
  detail: GameDetail;
  appid: string | null;
  plan: AutoPlan | null;
  planned: AutoPlan | null;
  recommendation: Recommendation | null;
  loadingWiki: boolean;
  settling: boolean;
  busy: boolean;
  running: boolean;
  runtimeBlocked: boolean;
  requiredTarget: string | null;
  expectedPbzTarget: string | null;
  requiredTargetMismatch: boolean;
  needsOverride: boolean;
  launchWanted: string;
  launchCommand: string;
  launchManualMergeRequired: boolean;
  launchReadable: boolean;
  launchLoaded: boolean;
  withLaunch: boolean;
  withSettings: boolean;
  refWanted: PlannedReframework | null;
  refPresent: boolean;
  pluginPresent: boolean;
  logSummary: string;
  logPill: ReactNode;
  onChangeWithLaunch: (enabled: boolean) => void;
  onChangeWithSettings: (enabled: boolean) => void;
  onRun: () => void;
  onRetryWiki: () => void;
  onRefreshLaunch: () => void;
  onManual: () => void;
  onLogs: () => void;
}

export function PreInstallChecklist({
  detail,
  appid,
  plan,
  planned,
  recommendation,
  loadingWiki,
  settling,
  busy,
  running,
  runtimeBlocked,
  requiredTarget,
  expectedPbzTarget,
  requiredTargetMismatch,
  needsOverride,
  launchWanted,
  launchCommand,
  launchManualMergeRequired,
  launchReadable,
  launchLoaded,
  withLaunch,
  withSettings,
  refWanted,
  refPresent,
  pluginPresent,
  logSummary,
  logPill,
  onChangeWithLaunch,
  onChangeWithSettings,
  onRun,
  onRetryWiki,
  onRefreshLaunch,
  onManual,
  onLogs,
}: Readonly<PreInstallChecklistProps>) {
  // REFramework, when this game needs it, goes first: it is what OptiScaler
  // hooks into, so it is the step everything below depends on.
  const refStep = refWanted && refWanted.automatic ? 1 : 0;
  const steps =
    refStep +
    1 +
    (planned && needsOverride && appid && withLaunch ? 1 : 0) +
    (planned && withSettings ? 1 : 0);
  let step = 0;
  const next = () => (step += 1);
  const runLabel = busy
    ? "Setting up…"
    : settling
      ? "Reading this game's entry…"
      : steps >= 4
        ? `Do all ${steps === 4 ? "four" : steps}`
        : steps === 3
          ? "Do all three"
          : steps === 2
            ? "Do both"
            : "Just install it";

  return (
    <>
      <PanelSection title={detail.name}>
        <PanelSectionRow>
          {loadingWiki ? (
            <Notice tone="info">Checking the OptiScaler wiki…</Notice>
          ) : planned && !runtimeBlocked ? (
            <Notice tone="success" title="This game can be set up automatically">
              Matched “{planned.game}” on the OptiScaler wiki
              {recommendation?.compatibility
                ? ` — reported ${recommendation.compatibility}`
                : ""}
              .
              {settling
                ? " Still reading this game's own entry — the steps below may fill in shortly."
                : ""}
            </Notice>
          ) : planned ? (
            <Notice tone="error" title="Automatic setup is unavailable">
              {plan?.blocked_reason ??
                "The bundled runtime does not meet this game's requirements."}
              {" You can continue with Manual setup."}
            </Notice>
          ) : (
            <WikiTrouble
              recommendation={recommendation}
              busy={busy}
              onRetry={onRetryWiki}
            />
          )}
        </PanelSectionRow>
        {(!planned || runtimeBlocked) && !loadingWiki ? (
          <PanelSectionRow>
            <Focusable style={{ display: "flex" }}>
              <DialogButton
                onClick={onManual}
                onOKActionDescription="Set this game up by hand"
                style={{ flexGrow: 1 }}
              >
                Manual setup
              </DialogButton>
            </Focusable>
          </PanelSectionRow>
        ) : null}
      </PanelSection>

      {planned ? (
        <>
          <PanelSection>
            {requiredTargetMismatch && requiredTarget ? (
              <PanelSectionRow>
                <Notice tone="error" title="Choose the required game folder before setup">
                  {detail.target_is_saved ? "Saved" : "Selected"}{" "}
                  <Mono>{shortenPath(detail.target)}</Mono>, but this game needs{" "}
                  <Mono>
                    {expectedPbzTarget ? shortenPath(expectedPbzTarget) : requiredTarget}
                  </Mono>
                  . Pick the <Mono>PBZ.exe</Mono> folder in Manual setup; setup is paused until it
                  matches.
                </Notice>
              </PanelSectionRow>
            ) : null}

            {refWanted ? (
              <PanelSectionRow>
                <Field
                  label={
                    <StepLabel
                      n={refWanted.automatic ? next() : undefined}
                      done={refPresent}
                    >
                      {refPresent ? "REFramework is already here" : "Install REFramework"}
                    </StepLabel>
                  }
                  description={
                    refPresent
                      ? `${detail.reframework?.dll ?? refWanted.dll} already exists — setup backs it up before installing the wiki build.`
                      : `Required by “${refWanted.source}” so OptiScaler can hook this game. ${reframeworkSummary(refWanted)}`
                  }
                  bottomSeparator="standard"
                  childrenLayout="inline"
                  childrenContainerWidth="min"
                  focusable
                >
                  {refWanted.automatic ? (
                    <span style={{ fontSize: "11px", opacity: 0.5 }}>required</span>
                  ) : (
                    <Pill color={BADGE_COLORS.warn}>you</Pill>
                  )}
                </Field>
              </PanelSectionRow>
            ) : null}

            {refWanted ? <PluginStep wanted={refWanted} present={pluginPresent} /> : null}

            <PanelSectionRow>
              <Field
                label={
                  <StepLabel n={next()}>
                    Install OptiScaler as <Mono>{planned.filename}</Mono>
                  </StepLabel>
                }
                description={`Into ${shortenPath(detail.target)}, next to the game executable.`}
                bottomSeparator="standard"
                childrenLayout="inline"
                childrenContainerWidth="min"
              >
                <span style={{ fontSize: "11px", opacity: 0.5 }}>required</span>
              </Field>
            </PanelSectionRow>

            {needsOverride && appid ? (
              <PanelSectionRow>
                <ToggleField
                  label={<StepLabel n={next()}>Set the Steam launch options</StepLabel>}
                  description={
                    launchManualMergeRequired
                      ? `Complex shell syntax in Steam — add ${launchWanted} manually.`
                      : planned.filename.toLowerCase().endsWith(".asi")
                        ? `${launchCommand} — required by wiki entry.`
                        : refWanted
                          ? `${launchCommand} — required so Proton loads ${planned.filename} and ${refWanted.dll}.`
                          : `${launchCommand} — required so Proton loads ${planned.filename}.`
                  }
                  checked={withLaunch}
                  disabled={busy || running || runtimeBlocked || requiredTargetMismatch}
                  bottomSeparator="standard"
                  onChange={onChangeWithLaunch}
                />
              </PanelSectionRow>
            ) : null}

            {!appid && needsOverride ? (
              <PanelSectionRow>
                <Notice tone="warn" title="Set the launch options yourself">
                  Custom folder game — add <Mono>{launchWanted}</Mono> in your launcher.
                </Notice>
              </PanelSectionRow>
            ) : null}

            <PanelSectionRow>
              <ToggleField
                label={
                  <StepLabel n={next()}>
                    {planned.settings.length > 0
                      ? `Apply the ${planned.settings.length} setting${
                          planned.settings.length === 1 ? "" : "s"
                        } the entry asks for`
                      : "Follow this game's wiki entry"}
                  </StepLabel>
                }
                description={
                  settingsSummary(planned) ||
                  "No special settings needed. Applied on setup, enable, or re-apply (never continuously)."
                }
                checked={withSettings}
                disabled={busy || running || runtimeBlocked || requiredTargetMismatch}
                bottomSeparator="standard"
                onChange={onChangeWithSettings}
              />
            </PanelSectionRow>

            {withSettings ? <HotkeyNote plan={planned} /> : null}

            {!detail.writable ? (
              <PanelSectionRow>
                <Notice tone="error" title="Folder is not writable">
                  <Mono>{shortenPath(detail.target)}</Mono>
                </Notice>
              </PanelSectionRow>
            ) : null}

            {running ? (
              <PanelSectionRow>
                <Notice tone="warn">Close the game before installing OptiScaler.</Notice>
              </PanelSectionRow>
            ) : null}

            <PanelSectionRow>
              <Focusable style={{ display: "flex" }}>
                <DialogButton
                  disabled={
                    busy ||
                    running ||
                    settling ||
                    runtimeBlocked ||
                    !detail.writable ||
                    requiredTargetMismatch ||
                    (withLaunch && Boolean(appid) && needsOverride && !launchReadable)
                  }
                  onClick={onRun}
                  onOKActionDescription="Set this game up"
                  style={{ flexGrow: 1 }}
                >
                  {runLabel}
                </DialogButton>
              </Focusable>
            </PanelSectionRow>
          </PanelSection>

          <PlanRequirements plan={planned} recommendation={recommendation} installed={false} />

          {needsOverride && appid && withLaunch && !launchReadable ? (
            <PanelSection>
              <PanelSectionRow>
                <Notice
                  tone={launchLoaded ? "error" : "info"}
                  title="Read Steam launch options before setup"
                >
                  {launchLoaded
                    ? "Steam did not report this game's current value. Setup will not replace it blindly."
                    : "Waiting for Steam to report the current value."}
                </Notice>
              </PanelSectionRow>
              {launchLoaded ? (
                <PanelSectionRow>
                  <Focusable style={{ display: "flex" }}>
                    <DialogButton
                      disabled={busy}
                      onClick={onRefreshLaunch}
                      onOKActionDescription="Read Steam launch options again"
                      style={{ flexGrow: 1 }}
                    >
                      Read again
                    </DialogButton>
                  </Focusable>
                </PanelSectionRow>
              ) : null}
            </PanelSection>
          ) : null}
        </>
      ) : null}

      <FoldRows
        installed={false}
        logSummary={logSummary}
        logPill={logPill}
        onManual={onManual}
        onLogs={onLogs}
      />

      <PanelSection>
        <PanelSectionRow>
          <Focusable
            focusWithinClassName="gpfocuswithin"
            style={{ fontSize: "12px", opacity: 0.6, padding: "4px 0", lineHeight: 1.45 }}
          >
            Nothing gets lost: any file OptiScaler replaces is set aside and put back when you
            remove it.
          </Focusable>
        </PanelSectionRow>
      </PanelSection>
    </>
  );
}
