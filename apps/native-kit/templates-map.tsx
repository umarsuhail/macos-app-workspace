import { DashboardGlass } from "./templates/dashboard-glass";
import { LoginGlass } from "./templates/login-glass";
import { PricingGlass } from "./templates/pricing-glass";
import { SettingsGlass } from "./templates/settings-glass";

/** Web templates the site can render live. */
export const webTemplates: Record<string, (p: { className?: string }) => React.ReactNode> = {
  "login-glass": LoginGlass,
  "dashboard-glass": DashboardGlass,
  "pricing-glass": PricingGlass,
  "settings-glass": SettingsGlass,
};
