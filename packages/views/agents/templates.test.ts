import { describe, expect, it } from "vitest";
import type { Skill } from "@multica/core/types";
import {
  AGENT_TEMPLATES,
  buildAgentStarterPackPlan,
  findAgentTemplate,
} from "./templates";

function makeSkill(id: string, name: string): Skill {
  return {
    id,
    workspace_id: "ws-1",
    name,
    description: "",
    content: "",
    config: {},
    files: [],
    created_by: null,
    created_at: "",
    updated_at: "",
  };
}

describe("agent templates", () => {
  it("defines the 9-agent knowledge work starter pack", () => {
    expect(AGENT_TEMPLATES).toHaveLength(9);
    expect(AGENT_TEMPLATES.map((template) => template.name)).toEqual([
      "Research Director",
      "Literature & Positioning Agent",
      "Manuscript Writer Agent",
      "Revision & Submission Agent",
      "Experiment Analyst Agent",
      "Large-Scale Data Analyst Agent",
      "Skill Engineer Agent",
      "Software Engineer Agent",
      "Code Reviewer / QA Agent",
    ]);
  });

  it("adds the default supplemental skills to the targeted templates", () => {
    expect(findAgentTemplate("research-director")?.suggestedSkills).toContain(
      "multica-workflow",
    );
    expect(
      findAgentTemplate("literature-positioning")?.suggestedSkills,
    ).toContain("deep-compilation-manuscript-integration");
    expect(findAgentTemplate("revision-submission")?.suggestedSkills).toContain(
      "paper-manuscript-audit",
    );
    expect(findAgentTemplate("skill-engineer")?.suggestedSkills).toContain(
      "verification-before-completion",
    );
    expect(findAgentTemplate("software-engineer")?.suggestedSkills).toEqual(
      expect.arrayContaining([
        "using-git-worktrees",
        "requesting-code-review",
      ]),
    );
    expect(findAgentTemplate("code-reviewer-qa")?.suggestedSkills).toContain(
      "gh-fix-ci",
    );
  });

  it("builds starter pack requests with private visibility by default", () => {
    const plan = buildAgentStarterPackPlan({
      runtimeId: "runtime-1",
      existingAgents: [],
      workspaceSkills: [],
    });

    expect(plan.skipped).toEqual([]);
    expect(plan.create).toHaveLength(9);
    expect(plan.create[0]).toMatchObject({
      templateId: "research-director",
      request: {
        name: "Research Director",
        runtime_id: "runtime-1",
        visibility: "private",
      },
      skillIds: [],
    });
  });

  it("skips agents that already exist by name, case-insensitively", () => {
    const plan = buildAgentStarterPackPlan({
      runtimeId: "runtime-1",
      existingAgents: [{ name: "research director" }, { name: "Software Engineer Agent" }],
      workspaceSkills: [],
    });

    expect(plan.skipped.map((template) => template.name)).toEqual([
      "Research Director",
      "Software Engineer Agent",
    ]);
    expect(plan.create).toHaveLength(7);
    expect(plan.create.some((entry) => entry.request.name === "Research Director")).toBe(false);
    expect(plan.create.some((entry) => entry.request.name === "Software Engineer Agent")).toBe(false);
  });

  it("does not treat archived agents as existing starter-pack specialists", () => {
    const plan = buildAgentStarterPackPlan({
      runtimeId: "runtime-1",
      existingAgents: [
        { name: "Research Director", archived_at: "2026-04-17T00:00:00Z" },
      ],
      workspaceSkills: [],
    });

    expect(plan.skipped).toEqual([]);
    expect(
      plan.create.some((entry) => entry.request.name === "Research Director"),
    ).toBe(true);
  });

  it("matches recommended workspace skills by name for each template", () => {
    const template = findAgentTemplate("manuscript-writer");
    expect(template).toBeTruthy();

    const plan = buildAgentStarterPackPlan({
      runtimeId: "runtime-1",
      existingAgents: [],
      workspaceSkills: [
        makeSkill("s-1", "humanizer"),
        makeSkill("s-2", "manuscript-writing-playbook"),
        makeSkill("s-3", "paper-manuscript-audit"),
      ],
      templateIds: [template!.id],
    });

    expect(plan.create).toHaveLength(1);
    expect(plan.create[0]?.skillIds).toEqual(["s-2", "s-1", "s-3"]);
  });

  it("matches workspace-facing and plugin-prefixed skill aliases", () => {
    const template = findAgentTemplate("code-reviewer-qa");
    expect(template).toBeTruthy();

    const plan = buildAgentStarterPackPlan({
      runtimeId: "runtime-1",
      existingAgents: [],
      workspaceSkills: [makeSkill("s-1", "github:gh-fix-ci")],
      templateIds: [template!.id],
    });

    expect(plan.create).toHaveLength(1);
    expect(plan.create[0]?.skillIds).toContain("s-1");
  });
});
