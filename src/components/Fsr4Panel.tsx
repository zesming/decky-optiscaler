import { ButtonItem, PanelSection, PanelSectionRow } from "@decky/ui";
import { toaster } from "@decky/api";
import { useCallback, useEffect, useState } from "react";
import {
  getFsr4Info,
  importFsr4Files,
  restoreFsr4Build,
  setFsr4Build,
  verifyInstall,
} from "../api";
import { STEAM_DECK_FSR4_BUILD_ID } from "../config/basic";
import type { Fsr4Build, Fsr4Source, GpuInfo, VerifyResult } from "../types";
import { shortenPath } from "../utils/format";
import { KeyValue, Mono, Notice, Pill } from "./Common";
import { BADGE_COLORS } from "./setup/helpers";

interface Props {
  targetDir: string;
  sources: Fsr4Source[];
  gpu: GpuInfo | undefined;
  running?: boolean;
  readOnly?: boolean;
  onBeforeMutation?: () => Promise<void> | void;
  onChanged: () => Promise<void> | void;
}

const GPU_NOTE: Record<string, string> = {
  native: "This GPU runs FSR 4 natively.",
  int8: "This GPU can run FSR 4 through the INT8 model.",
  experimental:
    "Official 4.1.2 includes RDNA2 and selected APU models. Confirm the active model in game.",
  unsupported:
    "Official FSR 4.1.2 supports selected AMD GPUs and APUs. Other devices may require a forced model; verify the in-game watermark.",
  unknown: "Could not identify this GPU from sysfs.",
};

/**
 * Reports what actually landed in the game folder.
 *
 * FSR 4 comes from the bundled FidelityFX SDK (amd_fidelityfx_upscaler_dx12.dll),
 * so the useful question is whether that file is really there and which version
 * it is — not whether some extra download is missing.
 */
export function Fsr4Panel({
  targetDir,
  sources,
  gpu,
  running = false,
  readOnly = false,
  onBeforeMutation,
  onChanged,
}: Props) {
  const [report, setReport] = useState<VerifyResult | null>(null);
  const [build, setBuild] = useState<Fsr4Build | null>(null);
  const [busy, setBusy] = useState(false);

  const verify = useCallback(async () => {
    try {
      setReport(await verifyInstall(targetDir));
      setBuild((await getFsr4Info(targetDir)).status.build ?? null);
    } catch (exc) {
      toaster.toast({ title: "Verification failed", body: String(exc) });
    }
  }, [targetDir]);

  useEffect(() => {
    void verify();
  }, [verify]);

  const ffx = report?.ffx_upscaler;
  const problems = report?.problems ?? [];
  const dllActionsDisabled = Boolean(busy || readOnly || running);
  const isLiteBuild = build?.id === STEAM_DECK_FSR4_BUILD_ID;

  return (
    <PanelSection title="Installed Files & FSR 4">
      <PanelSectionRow>
        <div style={{ padding: "2px 0" }}>
          <div style={{ marginBottom: "6px" }}>
            {report?.complete ? (
              <Pill color={BADGE_COLORS.success}>all files installed</Pill>
            ) : report ? (
              <Pill color={BADGE_COLORS.warn}>{problems.length} problem(s)</Pill>
            ) : (
              <Pill>checking…</Pill>
            )}
            {gpu?.generation ? <Pill>{gpu.generation}</Pill> : null}
          </div>
          <KeyValue label="Upscaler build" value={build?.label ?? "Unknown"} />
          <KeyValue
            label={<Mono>amd_fidelityfx_upscaler_dx12.dll</Mono>}
            value={ffx?.present ? `v${ffx.version ?? "?"}` : "missing"}
          />
          <KeyValue
            label="FSR 4 available from it"
            value={ffx?.fsr4_capable ? "yes" : "no"}
          />
        </div>
      </PanelSectionRow>

      {isLiteBuild ? (
        <PanelSectionRow>
          <Notice tone="info" title="Community Lite (experimental)">
            The model is 4.1.2 Lite; this modified DLL keeps a 4.1.1 resource version. Confirm
            the 4.1.2l-exact provider in OptiScaler's overlay. To return to official FSR 4.1.2
            or legacy 4.1.1b, close the game and use the buttons below. Selecting a settings
            preset alone does not restore this DLL.
          </Notice>
        </PanelSectionRow>
      ) : ffx?.fsr4_capable && build?.id === "bundled" ? (
        <PanelSectionRow>
          <Notice tone="success" title="FSR 4 is present">
            Official FSR 4.1.2 is bundled. Select <b>FSR 3.X/4</b> in Basic settings to use the
            installed library, then verify the active model with the in-game watermark. The
            community Lite preset replaces this DLL only when selected.
          </Notice>
        </PanelSectionRow>
      ) : ffx?.fsr4_capable && build?.known && build.id !== "bundled" ? (
        <PanelSectionRow>
          <Notice tone="info" title="Return to official FSR 4.1.2">
            Close the game, choose Restore bundled upscaler below, then select FSR 3.X/4 in
            Basic settings. Selecting a settings preset alone does not restore this DLL.
          </Notice>
        </PanelSectionRow>
      ) : null}

      {problems.length > 0 ? (
        <PanelSectionRow>
          <Notice tone="warn" title="Some files did not install cleanly">
            {problems.join(", ")}. For a changed FSR 4 build, enable it again in Basic settings
            or restore the bundled upscaler. Reinstall to repair other files.
          </Notice>
        </PanelSectionRow>
      ) : null}

      {gpu?.fsr4 ? (
        <PanelSectionRow>
          <Notice tone={gpu.fsr4 === "unsupported" ? "warn" : "info"} title="This device">
            {gpu.name ? `${gpu.name}. ` : ""}
            {GPU_NOTE[gpu.fsr4] ?? GPU_NOTE.unknown}
          </Notice>
        </PanelSectionRow>
      ) : null}

      {build?.known && build.id !== "bundled" ? (
        <PanelSectionRow>
          <ButtonItem
            layout="below"
            disabled={dllActionsDisabled}
            description={
              running
                ? "Close the game first."
                : "Close the game first. Keeps your upscaler and frame generation settings."
            }
            onClick={async () => {
              if (running || readOnly) return;
              setBusy(true);
              try {
                await onBeforeMutation?.();
                const result = await restoreFsr4Build(targetDir);
                if (!result.ok) throw new Error(result.error);
                toaster.toast({
                  title: "Bundled upscaler restored",
                  body: "Official FSR 4.1.2 DLL is back in place.",
                });
                await onChanged();
                await verify();
              } catch (error) {
                toaster.toast({
                  title: "Could not restore bundled upscaler",
                  body: String(error),
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            Restore bundled upscaler
          </ButtonItem>
        </PanelSectionRow>
      ) : null}

      {isLiteBuild ? (
        <PanelSectionRow>
          <ButtonItem
            layout="below"
            disabled={dllActionsDisabled}
            description={
              running
                ? "Close the game first."
                : "Compatibility fallback. Close the game first; keeps frame generation settings."
            }
            onClick={async () => {
              if (running || readOnly) return;
              setBusy(true);
              try {
                await onBeforeMutation?.();
                const result = await setFsr4Build(targetDir, "4.1.1b");
                if (!result.ok) throw new Error(result.error);
                toaster.toast({
                  title: "Legacy upscaler installed",
                  body: "FSR 4.1.1b DLL is now in place.",
                });
                await onChanged();
                await verify();
              } catch (error) {
                toaster.toast({
                  title: "Could not restore legacy upscaler",
                  body: String(error),
                });
              } finally {
                setBusy(false);
              }
            }}
          >
            Use legacy 4.1.1b
          </ButtonItem>
        </PanelSectionRow>
      ) : null}

      <PanelSectionRow>
        <ButtonItem layout="below" disabled={busy} onClick={() => void verify()}>
          Re-check installed files
        </ButtonItem>
      </PanelSectionRow>

      {sources.length > 0 ? (
        <>
          <PanelSectionRow>
            <Notice tone="info" title="Optional: driver FSR 4">
              OptiScaler can also take FSR 4 from AMD's <Mono>amdxcffx64.dll</Mono> instead of
              the bundled SDK. Only needed if you want a specific driver build — found these on
              this device:
            </Notice>
          </PanelSectionRow>
          {sources.map((source) => (
            <PanelSectionRow key={source.path}>
              <ButtonItem
                layout="below"
                disabled={dllActionsDisabled}
                description={running ? "Close the game first." : source.files.join(", ")}
                onClick={async () => {
                  if (running || readOnly) return;
                  setBusy(true);
                  try {
                    await onBeforeMutation?.();
                    const result = await importFsr4Files(targetDir, source.path);
                    if (result.ok) {
                      toaster.toast({
                        title: "Copied into game folder",
                        body: source.files.join(", "),
                      });
                      await onChanged();
                      await verify();
                    } else {
                      toaster.toast({ title: "Copy failed", body: String(result.error) });
                    }
                  } catch (exc) {
                    toaster.toast({ title: "Copy failed", body: String(exc) });
                  } finally {
                    setBusy(false);
                  }
                }}
              >
                {shortenPath(source.path)}
              </ButtonItem>
            </PanelSectionRow>
          ))}
        </>
      ) : null}
    </PanelSection>
  );
}
