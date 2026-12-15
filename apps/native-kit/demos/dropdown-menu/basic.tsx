"use client";
import { CreditCard, LogOut, Settings, User } from "lucide-react";
import { useState } from "react";
import { buttonVariants } from "../../kit/button";
import {
  DropdownMenu,
  DropdownMenuCheckboxItem,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../kit/dropdown-menu";

export default function DropdownMenuDemo() {
  const [compact, setCompact] = useState(false);
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className={buttonVariants({ variant: "outline" })}>My account</DropdownMenuTrigger>
      <DropdownMenuContent className="w-56">
        <DropdownMenuLabel>Signed in as sara@acme.com</DropdownMenuLabel>
        <DropdownMenuItem icon={<User />} shortcut="⌘P">Profile</DropdownMenuItem>
        <DropdownMenuItem icon={<CreditCard />} shortcut="⌘B">Billing</DropdownMenuItem>
        <DropdownMenuItem icon={<Settings />} shortcut="⌘,">Settings</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuCheckboxItem checked={compact} onCheckedChange={setCompact}>
          Compact mode
        </DropdownMenuCheckboxItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem icon={<LogOut />} variant="destructive">Sign out</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
