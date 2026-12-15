import { Calendar, Camera, Folder, Home, Mail, Music, Settings } from "lucide-react";
import { Dock, DockItem, DockSeparator } from "../../kit/dock";

const apps = [
  { label: "Home", icon: Home, active: true },
  { label: "Mail", icon: Mail, active: true },
  { label: "Calendar", icon: Calendar },
  { label: "Photos", icon: Camera },
  { label: "Music", icon: Music },
];

export default function DockDemo() {
  return (
    <div className="pt-12">
      <Dock material="glass">
        {apps.map((a) => (
          <DockItem key={a.label} label={a.label} active={a.active}>
            <span className="flex size-full items-center justify-center rounded-[22%] bg-gradient text-gradient-foreground">
              <a.icon className="size-1/2" />
            </span>
          </DockItem>
        ))}
        <DockSeparator />
        <DockItem label="Files">
          <span className="flex size-full items-center justify-center rounded-[22%] surface-muted">
            <Folder className="size-1/2" />
          </span>
        </DockItem>
        <DockItem label="Settings">
          <span className="flex size-full items-center justify-center rounded-[22%] surface-muted">
            <Settings className="size-1/2" />
          </span>
        </DockItem>
      </Dock>
    </div>
  );
}
