import {
  DialogButton,
  Field,
  Focusable,
  PanelSection,
  PanelSectionRow,
  ToggleField,
} from "@decky/ui";
import type { ReactNode } from "react";
import { liveStatusMessage } from "../../liveControl";
import type {
  AutoPlan,
  GameDetail,
  LiveStatus,
  PlannedReframework,
  Recommendation,
} from "../../types";
import { shortenPath } from "../../utils/format";
import { Mono, Notice, Pill } from "../Common";
import { RecoverySection } from "./RecoverySection";
import {
  BADGE_COLORS,
  FoldRows,
  HotkeyNote,
  PlanRequirements,
  PluginStep,
  StepLabel,
  WikiTrouble,
  liveReason,
  reframeworkSummary,
  settingsSummary,
} from "./helpers";

interface InstalledChecklistProps {
  detail: GameDetail;
  appid: string | null;
  planned: AutoPlan | null;
  recommendation: Recommendation | null;
  loadingWiki: boolean;
  auto: boolean;
  autoBusy: boolean;
  live: LiveStatus | null;
  busy: boolean;
  running: boolean;
  runtimeBlocked: boolean;
  runtimeCurrent: boolean;
  requiredTarget: string | null;
  expectedPbzTarget: string | null;
  requiredTargetMismatch: boolean;
  needsOverride: boolean;
  overrideSet: boolean;
  launchNow: string | null;
  launchWanted: string;
  launchCommand: string;
  launchManualMergeRequired: boolean;
  launchReadable: boolean;
  launchLoaded: boolean;
  refWanted: PlannedReframework | null;
  refPresent: boolean;
  pluginPresent: boolean;
  logSummary: string;
  logPill: ReactNode;
  removeError: string | null;
  hasRemoveRetry: boolean;
  restoreBusy: boolean;
  restoreError?: string | null;
  onSetAuto: (enabled: boolean) => Promise<void> | void;
  onApplyLaunchOptions: (enabled: boolean) => void;
  onRefreshLaunch: () => void;
  onAddReframework: () => void;
  onDropReframework: () => void;
  onRetryWiki: () => void;
  onReapply: () => void;
  onConfirmReset: () => void;
  onConfirmUninstall: () => void;
  onRetryUninstall: () => void;
  onRestore?: () => Promise<void> | void;
  onRetryRestoreLaunchOptions?: () => void;
  onManual: () => void;
  onLogs: () => void;
}

export function InstalledChecklist({
  detail,
  appid,
  planned,
  recommendation,
  loadingWiki,
  auto,
  autoBusy,
  live,
  busy,
  running,
  runtimeBlocked,
  runtimeCurrent,
  requiredTarget,
  expectedPbzTarget,
  requiredTargetMismatch,
  needsOverride,
  overrideSet,
  launchNow,
  launchWanted,
  launchCommand,
  launchManualMergeRequired,
  launchReadable,
  launchLoaded,
  refWanted,
  refPresent,
  pluginPresent,
  logSummary,
  logPill,
  removeError,
  hasRemoveRetry,
  restoreBusy,
  restoreError,
  onSetAuto,
  onApplyLaunchOptions,
  onRefreshLaunch,
  onAddReframework,
  onDropReframework,
  onRetryWiki,
  onReapply,
  onConfirmReset,
  onConfirmUninstall,
  onRetryUninstall,
  onRestore,
  onRetryRestoreLaunchOptions,
  onManual,
  onLogs,
}: Readonly<InstalledChecklistProps>) {
  const backedUp = detail.install.backed_up.length;
  const managed = detail.install.managed;
  const refRevision = detail.reframework?.revision ?? detail.install.reframework?.revision ?? null;
  const refManuallyPlaced = detail.install.reframework?.managed === false;
  const refDllName = detail.reframework?.dll ?? refWanted?.dll ?? "dinput8.dll";

  return (
    <>
      <PanelSection title={detail.name}>
        <PanelSectionRow>
          <Field
            label={
              <StepLabel done>
                Installed as <Mono>{detail.install.filename}</Mono>
              </StepLabel>
            }
            description={[
              detail.install.version ?? "unknown build",
              backedUp > 0 ? `${backedUp} file${backedUp === 1 ? "" : "s"} set aside` : null,
              managed ? "managed by this plugin" : "installed externally",
            ]
              .filter(Boolean)
              .join(" · ")}
            onClick={onManual}
            onActivate={onManual}
            focusable
            bottomSeparator="standard"
            childrenLayout="inline"
            childrenContainerWidth="min"
          >
            <Pill>change</Pill>
          </Field>
        </PanelSectionRow>

        {requiredTargetMismatch && requiredTarget ? (
          <PanelSectionRow>
            <Notice tone="error" title="This install is in the wrong game folder">
              OptiScaler is in <Mono>{shortenPath(detail.install.path)}</Mono>, but Phantom Blade
              Zero needs{" "}
              <Mono>{expectedPbzTarget ? shortenPath(expectedPbzTarget) : requiredTarget}</Mono>.{" "}
              {managed
                ? "Remove this install first, then choose the folder containing the main "
                : "This install was created outside this plugin — remove its files manually from that folder first, then choose the folder containing the main "}
              <Mono>PBZ.exe</Mono> in Manual setup. Automatic settings and launch changes are
              paused until then.
            </Notice>
          </PanelSectionRow>
        ) : null}

        {needsOverride && appid ? (
          launchReadable ? (
            <PanelSectionRow>
              <ToggleField
                label={
                  <StepLabel done={overrideSet}>
                    {overrideSet ? "Launch options set" : "Launch options not set"}
                  </StepLabel>
                }
                description={
                  !managed
                    ? "Installed outside this plugin — manage Steam launch options manually."
                    : overrideSet
                      ? launchNow ?? launchWanted
                      : launchManualMergeRequired
                        ? `Manual merge required — add ${launchWanted} to your Steam launch options yourself.`
                        : detail.install.filename?.toLowerCase().endsWith(".asi")
                          ? `This game's entry requires ${launchCommand}.`
                          : `Without ${launchCommand} Proton loads its own ${detail.install.filename}.`
                }
                checked={overrideSet}
                disabled={busy || !managed || requiredTargetMismatch}
                bottomSeparator="standard"
                onChange={onApplyLaunchOptions}
              />
            </PanelSectionRow>
          ) : (
            <>
              <PanelSectionRow>
                <Notice tone="error" title="Steam launch options could not be read">
                  The current value is unknown, so it was left unchanged. Retry the read before
                  adding or removing the OptiScaler override.
                </Notice>
              </PanelSectionRow>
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
            </>
          )
        ) : null}

        {refWanted ? (
          <>
            {refPresent && refManuallyPlaced ? (
              <PanelSectionRow>
                <Field
                  label={<StepLabel done>REFramework installed</StepLabel>}
                  description={[
                    refRevision
                      ? `Build ${refRevision.slice(0, 12)}`
                      : refWanted.variant === "pd-upscaler"
                        ? "pd-upscaler build"
                        : "nightly build",
                    "added manually outside this plugin",
                    `move ${refDllName} out of the game folder manually to disable`,
                  ].join(" · ")}
                  focusable
                  bottomSeparator="standard"
                  childrenLayout="inline"
                  childrenContainerWidth="min"
                >
                  <Pill>manual</Pill>
                </Field>
              </PanelSectionRow>
            ) : refWanted.automatic || refPresent ? (
              <PanelSectionRow>
                <ToggleField
                  label={
                    <StepLabel done={refPresent}>
                      {refPresent ? "REFramework installed" : "REFramework is missing"}
                    </StepLabel>
                  }
                  description={
                    running
                      ? "Close the game first."
                      : refPresent
                        ? [
                            refRevision
                              ? `Build ${refRevision.slice(0, 12)}`
                              : refWanted.variant === "pd-upscaler"
                                ? "pd-upscaler build"
                                : "nightly build",
                            "installed by this plugin",
                            "turn off if the game stops launching",
                          ].join(" · ")
                        : `Without it OptiScaler loads and changes nothing on screen — this game's
                           entry says so under “${refWanted.source}”. ${reframeworkSummary(refWanted)}`
                  }
                  checked={refPresent}
                  disabled={busy || running}
                  bottomSeparator="standard"
                  onChange={(checked) => (checked ? onAddReframework() : onDropReframework())}
                />
              </PanelSectionRow>
            ) : (
              <PanelSectionRow>
                <Field
                  label={<StepLabel done={false}>REFramework is missing</StepLabel>}
                  description={`Without it OptiScaler loads and changes nothing on screen —
                    this game's entry says so under “${refWanted.source}”. ${reframeworkSummary(refWanted)}`}
                  focusable
                  bottomSeparator="standard"
                  childrenLayout="inline"
                  childrenContainerWidth="min"
                >
                  <Pill color={BADGE_COLORS.warn}>you</Pill>
                </Field>
              </PanelSectionRow>
            )}
            <PluginStep wanted={refWanted} present={pluginPresent} />
          </>
        ) : null}

        {planned && auto ? <HotkeyNote plan={planned} /> : null}

        {!planned && !loadingWiki ? (
          recommendation && !recommendation.list_available ? (
            <PanelSectionRow>
              <WikiTrouble
                recommendation={recommendation}
                busy={busy}
                onRetry={onRetryWiki}
              />
            </PanelSectionRow>
          ) : (
            <PanelSectionRow>
              <Field
                label={<StepLabel>No wiki entry matched this game</StepLabel>}
                description="Nothing is being kept up to date for it. Pick an entry yourself under “Manual setup”, or leave the settings to you."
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
          )
        ) : null}

        {planned ? (
          <PanelSectionRow>
            <ToggleField
              label={
                <StepLabel done={auto}>
                  {autoBusy
                    ? "Applying wiki settings…"
                    : auto
                      ? "Using the wiki entry's settings"
                      : "Not using the wiki entry's settings"}
                </StepLabel>
              }
              description={
                !runtimeCurrent
                  ? "Upgrade the runtime in Setup before applying automatic settings."
                  : auto
                    ? `${settingsSummary(planned) || "No special settings"} — applied during setup, when enabled, or when re-applied. Wiki changes are not written continuously.`
                    : "Every option is yours. Turn this on to apply the wiki settings once; re-apply when you want to take a newer entry."
              }
              checked={auto}
              disabled={
                busy || autoBusy || runtimeBlocked || !runtimeCurrent || requiredTargetMismatch
              }
              bottomSeparator="standard"
              onChange={(checked) => void onSetAuto(checked)}
            />
          </PanelSectionRow>
        ) : null}

        {running ? (
          <PanelSectionRow>
            <Field
              label={
                <StepLabel done={liveStatusMessage(live).ready}>
                  {liveStatusMessage(live).ready ? "Running now" : "Running, without live control"}
                </StepLabel>
              }
              description={
                liveStatusMessage(live).ready
                  ? `Live control connected. ${logSummary}`
                  : liveReason(live)
              }
              onClick={onLogs}
              onActivate={onLogs}
              focusable
              bottomSeparator="standard"
              childrenLayout="inline"
              childrenContainerWidth="min"
            >
              {logPill}
            </Field>
          </PanelSectionRow>
        ) : null}
      </PanelSection>

      {planned ? <PlanRequirements plan={planned} recommendation={recommendation} installed /> : null}

      <RecoverySection
        detail={detail}
        appid={appid}
        runtimeCurrent={runtimeCurrent}
        busy={busy}
        running={running}
        restoreBusy={restoreBusy}
        restoreError={restoreError}
        launchNow={launchNow}
        launchLoaded={launchLoaded}
        onRestore={onRestore}
        onRetryRestoreLaunchOptions={onRetryRestoreLaunchOptions}
      />

      <FoldRows
        installed
        logSummary={logSummary}
        logPill={logPill}
        onManual={onManual}
        onLogs={onLogs}
      />

      {removeError && hasRemoveRetry ? (
        <PanelSection title="Removal needs a retry">
          <PanelSectionRow>
            <Notice tone="error" title="OptiScaler is still installed">
              {removeError}
            </Notice>
          </PanelSectionRow>
          <PanelSectionRow>
            <Focusable style={{ display: "flex" }}>
              <DialogButton
                disabled={busy || running}
                onClick={onRetryUninstall}
                onOKActionDescription="Retry the Steam update and remove OptiScaler"
                style={{ flexGrow: 1 }}
              >
                Retry Steam update and removal
              </DialogButton>
            </Focusable>
          </PanelSectionRow>
        </PanelSection>
      ) : null}

      <PanelSection>
        {!managed ? (
          <PanelSectionRow>
            <Notice tone="warn" title="Installed outside this plugin">
              This OptiScaler install was not created by this plugin, so Remove is disabled to
              avoid changing files or Steam launch options it does not own. Remove the files
              manually from <Mono>{shortenPath(detail.install.path)}</Mono>
              {requiredTargetMismatch && requiredTarget
                ? ` before selecting ${requiredTarget} in Manual setup`
                : ""}
              .
            </Notice>
          </PanelSectionRow>
        ) : null}
        {running ? (
          <PanelSectionRow>
            <Notice tone="warn">
              Close the game before re-applying or removing OptiScaler files.
            </Notice>
          </PanelSectionRow>
        ) : null}
        <PanelSectionRow>
          <Focusable style={{ display: "flex", gap: "8px" }} flow-children="horizontal">
            {planned ? (
              <DialogButton
                disabled={busy || running || runtimeBlocked || requiredTargetMismatch}
                onClick={onReapply}
                onOKActionDescription={
                  runtimeCurrent
                    ? "Set up again from the wiki"
                    : "Upgrade the OptiScaler runtime and apply the wiki settings"
                }
                style={{ flex: "1 1 0", minWidth: 0, fontSize: "13px", padding: "8px 6px" }}
              >
                {runtimeCurrent ? "Set up again" : "Upgrade runtime and re-apply"}
              </DialogButton>
            ) : null}
            <DialogButton
              disabled={busy || !runtimeCurrent}
              onClick={onConfirmReset}
              onOKActionDescription="Reset settings to stock"
              style={{ flex: "1 1 0", minWidth: 0, fontSize: "13px", padding: "8px 6px" }}
            >
              Reset settings
            </DialogButton>
            <DialogButton
              disabled={busy || running || !managed}
              onClick={onConfirmUninstall}
              onOKActionDescription="Remove OptiScaler"
              style={{
                flex: "1 1 0",
                minWidth: 0,
                fontSize: "13px",
                padding: "8px 6px",
                color: BADGE_COLORS.dangerText,
              }}
            >
              Remove
            </DialogButton>
          </Focusable>
        </PanelSectionRow>
        <PanelSectionRow>
          <Focusable
            focusWithinClassName="gpfocuswithin"
            style={{ fontSize: "12px", opacity: 0.6, padding: "4px 0", lineHeight: 1.45 }}
          >
            {!managed
              ? "Installed externally — remove its files manually from the game folder."
              : backedUp > 0
                ? `Removing puts back the ${backedUp} file${backedUp === 1 ? "" : "s"} it set aside.`
                : "Removing takes every file it installed back out."}
          </Focusable>
        </PanelSectionRow>
      </PanelSection>
    </>
  );
}
