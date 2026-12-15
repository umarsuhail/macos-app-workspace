import { Rocket, Sparkles, Zap } from "lucide-react";
import { RadioGroup, RadioGroupItem } from "../../kit/radio-group";

export default function RadioGroupCards() {
  return (
    <RadioGroup defaultValue="pro" variant="gradient" aria-label="Plan" className="w-full max-w-md">
      <RadioGroupItem value="hobby" label="Hobby" description="For side projects" icon={<Zap />} aside="Free" />
      <RadioGroupItem value="pro" label="Pro" description="For growing teams" icon={<Sparkles />} aside="$20" />
      <RadioGroupItem value="scale" label="Scale" description="Custom limits and SSO" icon={<Rocket />} aside="$80" />
    </RadioGroup>
  );
}
