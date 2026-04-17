import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Agent, Skill } from "@multica/core/types";

const mockApi = vi.hoisted(() => ({
  createAgent: vi.fn(),
  setAgentSkills: vi.fn(),
}));

const mockRuntimeQuery = vi.hoisted(() => ({
  data: [] as Array<Record<string, unknown>>,
  isLoading: false,
}));

const mockSkillQuery = vi.hoisted(() => ({
  data: [] as Skill[],
  isLoading: false,
}));

vi.mock("@multica/core/api", () => ({
  api: mockApi,
}));

vi.mock("@tanstack/react-query", () => ({
  useQuery: (options: { queryKey: string[] }) => (
    options.queryKey[0] === "runtime" ? mockRuntimeQuery : mockSkillQuery
  ),
}));

vi.mock("@multica/core/runtimes/queries", () => ({
  runtimeListOptions: (wsId: string) => ({
    queryKey: ["runtime", wsId],
  }),
}));

vi.mock("@multica/core/workspace/queries", () => ({
  skillListOptions: (wsId: string) => ({
    queryKey: ["skill", wsId],
  }),
}));

vi.mock("../runtimes/components/provider-logo", () => ({
  ProviderLogo: ({ provider }: { provider: string }) => <span>{provider}</span>,
}));

vi.mock("@multica/ui/components/ui/button", () => ({
  Button: ({
    children,
    disabled,
    onClick,
    className,
  }: {
    children: React.ReactNode;
    disabled?: boolean;
    onClick?: () => void;
    className?: string;
  }) => (
    <button type="button" className={className} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock("@multica/ui/components/ui/card", () => ({
  Card: ({
    children,
    role,
    tabIndex,
    onClick,
    onKeyDown,
    className,
  }: {
    children: React.ReactNode;
    role?: string;
    tabIndex?: number;
    onClick?: () => void;
    onKeyDown?: React.KeyboardEventHandler<HTMLDivElement>;
    className?: string;
  }) => (
    <div role={role} tabIndex={tabIndex} onClick={onClick} onKeyDown={onKeyDown} className={className}>
      {children}
    </div>
  ),
}));

vi.mock("@multica/ui/components/ui/input", () => ({
  Input: ({
    value,
    onChange,
    placeholder,
    autoFocus,
    type,
  }: {
    value?: string;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    placeholder?: string;
    autoFocus?: boolean;
    type?: string;
  }) => (
    <input
      autoFocus={autoFocus}
      type={type}
      value={value}
      onChange={onChange}
      placeholder={placeholder}
    />
  ),
}));

vi.mock("@multica/ui/components/ui/label", () => ({
  Label: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <label className={className}>{children}</label>
  ),
}));

vi.mock("@multica/ui/components/ui/popover", () => ({
  Popover: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PopoverTrigger: ({
    children,
    disabled,
    className,
  }: {
    children: React.ReactNode;
    disabled?: boolean;
    className?: string;
  }) => (
    <button type="button" disabled={disabled} className={className}>
      {children}
    </button>
  ),
  PopoverContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
  },
}));

import { StepAgent } from "./step-agent";

function makeRuntime() {
  return {
    id: "runtime-1",
    name: "Onboarding Runtime",
    provider: "openai",
    runtime_mode: "local",
    device_info: "MacBook Pro",
    owner_id: "user-1",
    status: "online",
  };
}

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: "skill-1",
    workspace_id: "ws-1",
    name: "requesting-code-review",
    description: "",
    content: "",
    config: {},
    files: [],
    created_by: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  } as Skill;
}

describe("StepAgent", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockRuntimeQuery.data = [makeRuntime()];
    mockRuntimeQuery.isLoading = false;
    mockSkillQuery.data = [];
    mockSkillQuery.isLoading = false;
    mockApi.createAgent.mockResolvedValue({ id: "agent-1" });
    mockApi.setAgentSkills.mockResolvedValue(undefined);
  });

  it("holds template creation until workspace skills finish loading", async () => {
    const user = userEvent.setup();
    mockSkillQuery.isLoading = true;

    render(
      <StepAgent
        wsId="ws-1"
        onNext={vi.fn()}
        onAgentCreated={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Software Engineer Agent/i }));

    expect(screen.getByRole("button", { name: "Create Agent" })).toBeDisabled();
    expect(
      screen.getByText("Loading workspace skills before creating this template agent."),
    ).toBeInTheDocument();
  });

  it("creates the agent with matched skills after workspace skills load", async () => {
    const user = userEvent.setup();
    const onNext = vi.fn();
    const onAgentCreated = vi.fn();
    mockSkillQuery.isLoading = true;

    const { rerender } = render(
      <StepAgent
        wsId="ws-1"
        onNext={onNext}
        onAgentCreated={onAgentCreated}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Software Engineer Agent/i }));
    expect(screen.getByRole("button", { name: "Create Agent" })).toBeDisabled();

    mockSkillQuery.isLoading = false;
    mockSkillQuery.data = [makeSkill()];

    rerender(
      <StepAgent
        wsId="ws-1"
        onNext={onNext}
        onAgentCreated={onAgentCreated}
      />,
    );

    const createButton = screen.getByRole("button", { name: "Create Agent" });
    await waitFor(() => expect(createButton).toBeEnabled());

    await user.click(createButton);

    await waitFor(() => {
      expect(mockApi.createAgent).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Software Engineer Agent",
          runtime_id: "runtime-1",
        }),
      );
    });
    expect(mockApi.setAgentSkills).toHaveBeenCalledWith("agent-1", {
      skill_ids: ["skill-1"],
    });
    expect(onAgentCreated).toHaveBeenCalledWith({ id: "agent-1" } as Agent);
    expect(onNext).toHaveBeenCalled();
  });

  it("reapplies template defaults after going back to the template grid", async () => {
    const user = userEvent.setup();

    render(
      <StepAgent
        wsId="ws-1"
        onNext={vi.fn()}
        onAgentCreated={vi.fn()}
      />,
    );

    await user.click(screen.getByRole("button", { name: /Research Director/i }));
    const nameInput = screen.getByPlaceholderText("e.g. Coding Agent");
    expect(nameInput).toHaveValue("Research Director");

    await user.clear(nameInput);
    await user.type(nameInput, "Custom Director");

    await user.click(screen.getByRole("button", { name: "Back to templates" }));
    await user.click(screen.getByRole("button", { name: /Research Director/i }));

    expect(screen.getByPlaceholderText("e.g. Coding Agent")).toHaveValue("Research Director");
  });
});
