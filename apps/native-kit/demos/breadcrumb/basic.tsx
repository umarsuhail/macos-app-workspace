import { Home } from "lucide-react";
import { Breadcrumb } from "../../kit/breadcrumb";

export default function BreadcrumbDemo() {
  return (
    <div className="grid justify-items-center gap-4">
      <Breadcrumb items={[{ label: "Home", href: "#", icon: <Home /> }, { label: "Components", href: "#" }, { label: "Breadcrumb" }]} />
      <Breadcrumb
        separator="slash"
        maxItems={3}
        items={[{ label: "acme", href: "#" }, { label: "web", href: "#" }, { label: "src", href: "#" }, { label: "app", href: "#" }, { label: "page.tsx" }]}
      />
    </div>
  );
}
