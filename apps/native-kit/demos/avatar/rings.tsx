import { Avatar } from "../../kit/avatar";

export default function AvatarRings() {
  return (
    <div className="flex flex-wrap items-center justify-center gap-5">
      <Avatar fallback="Sara Ali" status="online" />
      <Avatar fallback="Omar Haddad" size={48} ring="gradient" />
      <Avatar fallback="Lina K" size={56} ring="gradient" status="busy" />
      <Avatar fallback="Yusuf" size={56} shape="square" status="away" />
      <Avatar fallback="Mia Chen" size={64} ring="primary" status="offline" />
    </div>
  );
}
