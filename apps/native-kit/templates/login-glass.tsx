/**
 * Glass sign-in page. Works as a Server Component.
 *
 *   // app/login/page.tsx
 *   import { LoginGlass } from "@/components/templates/login-glass";
 *   export default function Page() {
 *     return <LoginGlass action={signIn} />;   // signIn: your server action
 *   }
 */
import { Aurora } from "../kit/aurora";
import { Button } from "../kit/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "../kit/card";
import { Checkbox } from "../kit/checkbox";
import { Input } from "../kit/input";
import { Label } from "../kit/label";
import { Separator } from "../kit/separator";
import { materialClass } from "../kit/material";
import type { Material } from "../kit/themes";
import { cn } from "../kit/utils";

export type LoginGlassProps = {
  /** A server action or URL that receives email, password and remember. */
  action?: string | ((formData: FormData) => void | Promise<void>);
  /** "solid" | "glass" | "frosted". Default "glass". */
  material?: Material;
  className?: string;
};

export function LoginGlass({ action, material = "glass", className }: LoginGlassProps) {
  return (
    <div className={cn(materialClass(material), "relative isolate flex min-h-full items-center justify-center overflow-hidden p-4", className)}>
      <Aurora intensity="vivid" />

      <Card className="w-full max-w-sm">
        <CardHeader className="items-center text-center">
          <div className="mb-2 grid size-11 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-lg">
            <svg viewBox="0 0 24 24" className="size-5" fill="none" aria-hidden="true">
              <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
            </svg>
          </div>
          <CardTitle className="text-xl">Welcome back</CardTitle>
          <CardDescription>Sign in to continue</CardDescription>
        </CardHeader>

        <form action={action}>
          <CardContent className="grid gap-4">
            <div className="grid gap-2">
              <Label htmlFor="login-email">Email</Label>
              <Input id="login-email" name="email" type="email" autoComplete="email" placeholder="you@example.com" required />
            </div>
            <div className="grid gap-2">
              <div className="flex items-center justify-between">
                <Label htmlFor="login-password">Password</Label>
                <a href="#" className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">
                  Forgot password?
                </a>
              </div>
              <Input id="login-password" name="password" type="password" autoComplete="current-password" required />
            </div>
            <Checkbox name="remember" label="Keep me signed in" />
            <Button type="submit" className="w-full">Sign in</Button>

            <div className="flex items-center gap-3 text-xs text-muted-foreground">
              <Separator className="flex-1" />
              or
              <Separator className="flex-1" />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <Button variant="glass">Passkey</Button>
              <Button variant="glass">Magic link</Button>
            </div>
          </CardContent>
        </form>

        <CardFooter className="justify-center text-sm text-muted-foreground">
          New here?
          <a href="#" className="ml-1 font-medium text-foreground underline-offset-4 hover:underline">
            Create an account
          </a>
        </CardFooter>
      </Card>
    </div>
  );
}
