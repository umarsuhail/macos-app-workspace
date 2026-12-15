import { Settings2 } from "lucide-react";
import { buttonVariants } from "../../kit/button";
import { Input } from "../../kit/input";
import { Label } from "../../kit/label";
import { Popover, PopoverContent, PopoverTrigger } from "../../kit/popover";

export default function PopoverDemo() {
  return (
    <Popover>
      <PopoverTrigger className={buttonVariants({ variant: "outline" })}>
        <Settings2 /> Dimensions
      </PopoverTrigger>
      <PopoverContent className="w-72" align="start">
        <div className="grid gap-4">
          <div className="grid gap-1">
            <h4 className="font-medium leading-none">Dimensions</h4>
            <p className="text-sm text-muted-foreground">Set the size of the layer.</p>
          </div>
          <div className="grid grid-cols-3 items-center gap-3">
            <Label htmlFor="pw">Width</Label>
            <Input id="pw" defaultValue="100%" size="sm" className="col-span-2" />
            <Label htmlFor="ph">Height</Label>
            <Input id="ph" defaultValue="25px" size="sm" className="col-span-2" />
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}
