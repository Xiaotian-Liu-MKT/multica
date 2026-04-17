import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { Agent, RuntimeDevice, Skill } from "@multica/core/types";

const mockApi = vi.hoisted(() => ({
  createAgent: vi.fn(),
  setAgentSkills: vi.fn(),
}));

vi.mock("@multica/core/api", () => ({
  api: mockApi,
}));

vi.mock("@multica/ui/components/ui/dialog", () => ({
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogContent: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <div className={className}>{children}</div>
  ),
  DialogHeader: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  DialogTitle: ({ children }: { children: React.ReactNode }) => <h1>{children}</h1>,
  DialogDescription: ({ children }: { children: React.ReactNode }) => <p>{children}</p>,
  DialogFooter: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));

vi.mock("@multica/ui/components/ui/button", () => ({
  Button: ({
    children,
    disabled,
    onClick,
    className,
    variant,
  }: {
    children: React.ReactNode;
    disabled?: boolean;
    onClick?: () => void;
    className?: string;
    variant?: string;
  }) => (
    <button type="button" className={className} data-variant={variant} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock("@multica/ui/components/ui/label", () => ({
  Label: ({ children, className }: { children: React.ReactNode; className?: string }) => (
    <label className={className}>{children}</label>
  ),
}));

type SelectContextValue = {
  value: string;
  onValueChange?: (value: string) => void;
  registerItem: (item: { value: string; label: string }) => void;
  items: Array<{ value: string; label: string }>;
};

const SelectContext = createContext<SelectContextValue | null>(null);

vi.mock("@multica/ui/components/ui/select", () => ({
  Select: ({
    children,
    value,
    onValueChange,
  }: {
    children: React.ReactNode;
    value?: string;
    onValueChange?: (value: string) => void;
  }) => {
    const [items, setItems] = useState<Array<{ value: string; label: string }>>([]);
    const registerItem = (item: { value: string; label: string }) => {
      setItems((current) => (
        current.some((existing) => existing.value === item.value)
          ? current
          : [...current, item]
      ));
    };
    const contextValue = useMemo(
      () => ({ value: value ?? "", onValueChange, registerItem, items }),
      [items, onValueChange, value],
    );
    return <SelectContext.Provider value={contextValue}>{children}</SelectContext.Provider>;
  },
  SelectTrigger: ({ children, className }: { children: React.ReactNode; className?: string }) => {
    const context = useContext(SelectContext);
    if (!context) {
      return <div className={className}>{children}</div>;
    }
    return (
      <select
        className={className}
        value={context.value}
        onChange={(event) => context.onValueChange?.(event.target.value)}
      >
        {context.items.map((item) => (
          <option key={item.value} value={item.value}>
            {item.label}
          </option>
        ))}
      </select>
    );
  },
  SelectValue: () => null,
  SelectContent: ({ children }: { children: React.ReactNode }) => <div hidden>{children}</div>,
  SelectItem: ({
    children,
    value,
  }: {
    children: React.ReactNode;
    value: string;
  }) => {
    const context = useContext(SelectContext);
    const label = typeof children === "string" ? children : String(children);
    useEffect(() => {
      context?.registerItem({ value, label });
    }, [context, label, value]);
    return null;
  },
}));

vi.mock("sonner", () => ({
  toast: {
    error: vi.fn(),
    success: vi.fn(),
  },
}));

import { CreateStarterPackDialog } from "./create-starter-pack-dialog";

function makeRuntime(overrides: Partial<RuntimeDevice> = {}): RuntimeDevice {
  return {
    id: "runtime-1",
    name: "Runtime 1",
    provider: "openai",
    runtime_mode: "local",
    device_info: "Device",
    owner_id: "user-1",
    status: "online",
    created_at: "",
    updated_at: "",
    ...overrides,
  } as RuntimeDevice;
}

function makeSkill(overrides: Partial<Skill> = {}): Skill {
  return {
    id: "skill-1",
    workspace_id: "ws-1",
    name: "multica-workflow",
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

function makeAgent(overrides: Partial<Agent> = {}): Agent {
  return {
    id: "agent-1",
    workspace_id: "ws-1",
    name: "Existing Agent",
    description: "",
    instructions: "",
    visibility: "private",
    archived_at: null,
    runtime_id: "runtime-1",
    created_by: null,
    created_at: "",
    updated_at: "",
    ...overrides,
  } as Agent;
}

describe("CreateStarterPackDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockApi.createAgent.mockResolvedValue({ id: "created-agent" });
    mockApi.setAgentSkills.mockResolvedValue(undefined);
  });

  it("disables starter-pack creation while workspace skills are still loading", () => {
    render(
      <CreateStarterPackDialog
        open
        agents={[]}
        runtimes={[makeRuntime()]}
        workspaceSkills={[makeSkill()]}
        workspaceSkillsLoading
        onClose={vi.fn()}
        onCreated={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    expect(screen.getByRole("button", { name: "Create Starter Pack" })).toBeDisabled();
  });

  it("falls back to the first valid runtime when the selected runtime disappears", async () => {
    const user = userEvent.setup();
    const onCreated = vi.fn().mockResolvedValue(undefined);
    const { rerender } = render(
      <CreateStarterPackDialog
        open
        agents={[]}
        runtimes={[makeRuntime(), makeRuntime({ id: "runtime-2", name: "Runtime 2" })]}
        workspaceSkills={[makeSkill()]}
        workspaceSkillsLoading={false}
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );

    const runtimeSelect = screen.getByRole("combobox");
    await user.selectOptions(runtimeSelect, "runtime-2");
    expect(runtimeSelect).toHaveValue("runtime-2");

    rerender(
      <CreateStarterPackDialog
        open
        agents={[]}
        runtimes={[makeRuntime()]}
        workspaceSkills={[makeSkill()]}
        workspaceSkillsLoading={false}
        onClose={vi.fn()}
        onCreated={onCreated}
      />,
    );

    await waitFor(() => expect(screen.getByRole("combobox")).toHaveValue("runtime-1"));

    await user.click(screen.getByRole("button", { name: "Create Starter Pack" }));

    await waitFor(() => {
      expect(mockApi.createAgent).toHaveBeenCalledWith(
        expect.objectContaining({
          runtime_id: "runtime-1",
        }),
      );
    });
  });

  it("disables creation when no valid runtime is available", () => {
    render(
      <CreateStarterPackDialog
        open
        agents={[makeAgent({ name: "Research Director" })]}
        runtimes={[]}
        workspaceSkills={[]}
        workspaceSkillsLoading={false}
        onClose={vi.fn()}
        onCreated={vi.fn().mockResolvedValue(undefined)}
      />,
    );

    const createButton = screen.getByRole("button", { name: "Create Starter Pack" });
    expect(createButton).toBeDisabled();
    expect(mockApi.createAgent).not.toHaveBeenCalled();
  });
});
