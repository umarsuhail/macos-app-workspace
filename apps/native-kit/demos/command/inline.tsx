import { Command } from "../../kit/command";
import { FolderGit2, GitBranch, GitPullRequest, Rocket } from "lucide-react";

export default function CommandInline() {
  return (
    <Command
      className="surface w-full max-w-md rounded-2xl border shadow-xl"
      placeholder="Jump to…"
      groups={[
        {
          heading: "Project",
          items: [
            { id: "deploy", label: "Deploy to production", icon: <Rocket />, shortcut: "⌘D" },
            { id: "branch", label: "Create branch", icon: <GitBranch /> },
            { id: "pr", label: "Open pull requests", icon: <GitPullRequest /> },
            { id: "repo", label: "Repository settings", icon: <FolderGit2 /> },
          ],
        },
      ]}
    />
  );
}
