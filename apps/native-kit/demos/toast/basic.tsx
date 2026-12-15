"use client";
import { Button } from "../../kit/button";
import { useToast } from "../../kit/toast";

export default function ToastDemo() {
  const { toast } = useToast();
  return (
    <div className="flex flex-wrap justify-center gap-2">
      <Button variant="outline" onClick={() => toast({ title: "Saved", description: "Your changes are live." })}>Show toast</Button>
      <Button variant="success" onClick={() => toast({ title: "Payment received", variant: "success" })}>Success</Button>
      <Button variant="destructive" onClick={() => toast({ title: "Couldn't send", description: "Check your connection.", variant: "destructive" })}>
        Error
      </Button>
    </div>
  );
}
