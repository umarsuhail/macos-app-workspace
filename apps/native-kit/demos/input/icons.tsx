import { AtSign, Eye, Search } from "lucide-react";
import { Input } from "../../kit/input";
import { Kbd } from "../../kit/kbd";

export default function InputIcons() {
  return (
    <div className="grid w-full max-w-sm gap-4">
      <Input startIcon={<Search />} endIcon={<Kbd size="sm">⌘K</Kbd>} placeholder="Search docs" aria-label="Search docs" />
      <Input startIcon={<AtSign />} placeholder="username" aria-label="Username" />
      <Input type="password" endIcon={<Eye />} defaultValue="hunter2hunter2" aria-label="Password" size="lg" />
    </div>
  );
}
