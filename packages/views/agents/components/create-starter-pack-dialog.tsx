"use client";

import { useEffect, useMemo, useState } from "react";
import { AlertCircle, Loader2, Sparkles } from "lucide-react";
import type { Agent, RuntimeDevice, Skill } from "@multica/core/types";
import { api } from "@multica/core/api";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@multica/ui/components/ui/dialog";
import { Button } from "@multica/ui/components/ui/button";
import { Label } from "@multica/ui/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@multica/ui/components/ui/select";
import { toast } from "sonner";
import { buildAgentStarterPackPlan } from "../templates";

export function CreateStarterPackDialog({
  open,
  agents,
  runtimes,
  workspaceSkills,
  workspaceSkillsLoading,
  onClose,
  onCreated,
}: {
  open: boolean;
  agents: Agent[];
  runtimes: RuntimeDevice[];
  workspaceSkills: Skill[];
  workspaceSkillsLoading?: boolean;
  onClose: () => void;
  onCreated: (createdAgentId: string | null) => Promise<void>;
}) {
  const [selectedRuntimeId, setSelectedRuntimeId] = useState(runtimes[0]?.id ?? "");
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    if (selectedRuntimeId && runtimes.some((runtime) => runtime.id === selectedRuntimeId)) {
      return;
    }
    if (runtimes[0]) {
      setSelectedRuntimeId(runtimes[0].id);
      return;
    }
    if (selectedRuntimeId) {
      setSelectedRuntimeId("");
    }
  }, [runtimes, selectedRuntimeId]);

  const selectedRuntime = runtimes.find((runtime) => runtime.id === selectedRuntimeId) ?? null;

  const plan = useMemo(
    () =>
      buildAgentStarterPackPlan({
        runtimeId: selectedRuntime?.id ?? "",
        existingAgents: agents,
        workspaceSkills,
      }),
    [selectedRuntime, agents, workspaceSkills],
  );

  const handleSubmit = async () => {
    if (!selectedRuntime || workspaceSkillsLoading || creating) return;
    if (plan.create.length === 0) {
      toast.error("All starter pack agents already exist in this workspace");
      onClose();
      return;
    }

    setCreating(true);
    let firstCreatedAgentId: string | null = null;
    let createdCount = 0;
    let skillWarningCount = 0;
    let failedCount = 0;

    try {
      for (const entry of plan.create) {
        try {
          const agent = await api.createAgent(entry.request);
          createdCount += 1;
          firstCreatedAgentId ??= agent.id;

          if (entry.skillIds.length > 0) {
            try {
              await api.setAgentSkills(agent.id, { skill_ids: entry.skillIds });
            } catch {
              skillWarningCount += 1;
            }
          }
        } catch {
          failedCount += 1;
        }
      }

      await onCreated(firstCreatedAgentId);

      if (createdCount > 0) {
        const parts = [`Created ${createdCount} starter pack agent${createdCount === 1 ? "" : "s"}`];
        if (plan.skipped.length > 0) {
          parts.push(`${plan.skipped.length} skipped`);
        }
        if (skillWarningCount > 0) {
          parts.push(`${skillWarningCount} missing skill assignment${skillWarningCount === 1 ? "" : "s"}`);
        }
        if (failedCount > 0) {
          parts.push(`${failedCount} failed`);
        }
        toast.success(parts.join(" · "));
      } else if (failedCount > 0) {
        toast.error("Starter pack creation failed");
      }

      onClose();
    } finally {
      setCreating(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => { if (!nextOpen) onClose(); }}>
      <DialogContent className="sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Create 9-Agent Starter Pack</DialogTitle>
          <DialogDescription>
            Create the research, data, skills, and software specialist set on one runtime. Existing agents with matching names are skipped automatically.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div>
            <Label className="text-xs text-muted-foreground">Runtime</Label>
            <Select
              value={selectedRuntimeId}
              onValueChange={(value) => setSelectedRuntimeId(value ?? "")}
            >
              <SelectTrigger className="mt-1">
                <SelectValue>
                  {(value: string | null) => {
                    if (!value) return "Select runtime";
                    const runtime = runtimes.find((item) => item.id === value);
                    return runtime ? runtime.name : "Select runtime";
                  }}
                </SelectValue>
              </SelectTrigger>
              <SelectContent>
                {runtimes.map((runtime) => (
                  <SelectItem key={runtime.id} value={runtime.id}>
                    {runtime.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex items-start gap-2">
              <Sparkles className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
              <div className="min-w-0 text-sm">
                <div className="font-medium">This starter pack creates:</div>
                <div className="mt-2 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
                  {plan.create.map((entry) => (
                    <div key={entry.templateId}>{entry.request.name}</div>
                  ))}
                  {plan.skipped.map((template) => (
                    <div key={template.id} className="opacity-60">
                      {template.name} (already exists)
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="rounded-lg border border-info/20 bg-info/5 px-3 py-2 text-xs text-muted-foreground">
            Visibility defaults to <span className="font-medium text-foreground">private</span>. Matching workspace skills are auto-assigned when available; local runtime skills still work automatically.
          </div>

          {runtimes.length === 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/5 px-3 py-2 text-xs text-warning">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>Connect a runtime before creating the starter pack.</span>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            disabled={!selectedRuntime || workspaceSkillsLoading || creating || plan.create.length === 0}
          >
            {creating ? (
              <>
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                Creating...
              </>
            ) : (
              "Create Starter Pack"
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
