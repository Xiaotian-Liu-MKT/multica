import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { CreateAgentRequest, MemberWithUser, RuntimeDevice, Skill } from "@multica/core/types";

vi.mock("../../runtimes/components/provider-logo", () => ({
  ProviderLogo: ({ provider }: { provider: string }) => <span>{provider}</span>,
}));

vi.mock("../../common/actor-avatar", () => ({
  ActorAvatar: ({ actorId }: { actorId: string }) => <span>{actorId}</span>,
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

vi.mock("@multica/ui/components/ui/button", () => ({
  Button: ({
    children,
    disabled,
    onClick,
    variant,
    className,
  }: {
    children: React.ReactNode;
    disabled?: boolean;
    onClick?: () => void;
    variant?: string;
    className?: string;
  }) => (
    <button type="button" data-variant={variant} className={className} disabled={disabled} onClick={onClick}>
      {children}
    </button>
  ),
}));

vi.mock("@multica/ui/components/ui/input", () => ({
  Input: ({
    value,
    onChange,
    onKeyDown,
    placeholder,
    className,
    autoFocus,
    type,
  }: {
    value?: string;
    onChange?: React.ChangeEventHandler<HTMLInputElement>;
    onKeyDown?: React.KeyboardEventHandler<HTMLInputElement>;
    placeholder?: string;
    className?: string;
    autoFocus?: boolean;
    type?: string;
  }) => (
    <input
      autoFocus={autoFocus}
      type={type}
      value={value}
      onChange={onChange}
      onKeyDown={onKeyDown}
      placeholder={placeholder}
      className={className}
    />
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
  },
}));

import { CreateAgentDialog } from "./create-agent-dialog";

type OnCreate = (payload: {
  request: CreateAgentRequest;
  skillIds: string[];
}) => Promise<void>;

function makeRuntime(overrides: Partial<RuntimeDevice> = {}): RuntimeDevice {
  return {
    id: "runtime-1",
    name: "Primary Runtime",
    provider: "openai",
    runtime_mode: "local",
    device_info: "MacBook Pro",
    owner_id: "user-1",
    status: "online",
    created_at: "",
    updated_at: "",
    ...overrides,
  } as RuntimeDevice;
}

function makeMember(overrides: Partial<MemberWithUser> = {}): MemberWithUser {
  return {
    user_id: "user-1",
    name: "Alice",
    email: "alice@example.com",
    role: "admin",
    ...overrides,
  } as MemberWithUser;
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

function renderDialog({
  workspaceSkillsLoading = false,
  workspaceSkills = [],
  onCreate = vi.fn<OnCreate>().mockResolvedValue(undefined),
}: {
  workspaceSkillsLoading?: boolean;
  workspaceSkills?: Skill[];
  onCreate?: OnCreate;
} = {}) {
  const onClose = vi.fn();
  render(
    <CreateAgentDialog
      runtimes={[makeRuntime()]}
      runtimesLoading={false}
      workspaceSkillsLoading={workspaceSkillsLoading}
      members={[makeMember()]}
      workspaceSkills={workspaceSkills}
      currentUserId="user-1"
      onClose={onClose}
      onCreate={onCreate}
    />,
  );
  return { onClose, onCreate };
}

describe("CreateAgentDialog", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("blocks template creation while workspace skills are still loading", async () => {
    const user = userEvent.setup();
    const { onCreate } = renderDialog({ workspaceSkillsLoading: true });

    await user.selectOptions(screen.getByRole("combobox"), "software-engineer");

    expect(screen.getByPlaceholderText("e.g. Deep Research Agent")).toHaveValue("Software Engineer Agent");
    expect(screen.getByText(/Loading workspace skills\.\.\./)).toBeInTheDocument();

    const createButton = screen.getByRole("button", { name: "Create" });
    expect(createButton).toBeDisabled();

    fireEvent.keyDown(screen.getByPlaceholderText("e.g. Deep Research Agent"), {
      key: "Enter",
      code: "Enter",
    });

    expect(onCreate).not.toHaveBeenCalled();
  });

  it("allows custom agent creation while workspace skills are loading", async () => {
    const user = userEvent.setup();
    const onCreate = vi.fn().mockResolvedValue(undefined);
    const { onClose } = renderDialog({
      workspaceSkillsLoading: true,
      onCreate,
    });

    await user.type(screen.getByPlaceholderText("e.g. Deep Research Agent"), "Custom Builder");

    const createButton = screen.getByRole("button", { name: "Create" });
    await waitFor(() => expect(createButton).toBeEnabled());
    await user.click(createButton);

    expect(onCreate).toHaveBeenCalledWith({
      request: expect.objectContaining<CreateAgentRequest>({
        name: "Custom Builder",
        description: "",
        instructions: undefined,
        runtime_id: "runtime-1",
        visibility: "private",
      }),
      skillIds: [],
    });
    expect(onClose).toHaveBeenCalled();
  });

  it("clears template-provided fields when switching back to start from scratch", async () => {
    const user = userEvent.setup();
    renderDialog({
      workspaceSkills: [makeSkill()],
    });

    const templateSelect = screen.getByRole("combobox");
    await user.selectOptions(templateSelect, "software-engineer");

    expect(screen.getByPlaceholderText("e.g. Deep Research Agent")).toHaveValue("Software Engineer Agent");
    expect(screen.getByPlaceholderText("What does this agent do?")).toHaveValue(
      "Implements features, fixes bugs, refactors safely, and validates code changes with tests and focused verification.",
    );

    await user.click(screen.getByRole("button", { name: /Workspace/i }));
    expect(screen.getByRole("button", { name: /Workspace/i })).toHaveClass("border-primary");

    await user.selectOptions(templateSelect, "custom");

    expect(screen.getByPlaceholderText("e.g. Deep Research Agent")).toHaveValue("");
    expect(screen.getByPlaceholderText("What does this agent do?")).toHaveValue("");
    expect(screen.getByRole("button", { name: /Private/i })).toHaveClass("border-primary");
    expect(screen.getByRole("button", { name: /Workspace/i })).not.toHaveClass("border-primary");
  });
});
