import { Avatar, AvatarGroup } from "../../kit/avatar";

const team = ["Sara Ali", "Omar Haddad", "Lina Kays", "Yusuf Rahman", "Mia Chen", "Noah Park", "Ava Stone"];

export default function AvatarGroupDemo() {
  return (
    <div className="flex items-center gap-3">
      <AvatarGroup max={4} size={40}>
        {team.map((n) => (
          <Avatar key={n} fallback={n} />
        ))}
      </AvatarGroup>
      <span className="text-sm text-muted-foreground">7 people are editing</span>
    </div>
  );
}
