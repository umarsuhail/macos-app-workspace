import { Tabs, TabsContent, TabsList, TabsTrigger, type TabsVariant } from "../../kit/tabs";

const variants: TabsVariant[] = ["default", "underline", "pills", "gradient"];

export default function TabsVariants() {
  return (
    <div className="grid w-full max-w-md gap-6">
      {variants.map((v) => (
        <Tabs key={v} defaultValue="overview" variant={v}>
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="analytics">Analytics</TabsTrigger>
            <TabsTrigger value="reports">Reports</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="text-sm text-muted-foreground">
            variant=&quot;{v}&quot; — the highlight slides between tabs.
          </TabsContent>
          <TabsContent value="analytics" className="text-sm text-muted-foreground">Charts and trends.</TabsContent>
          <TabsContent value="reports" className="text-sm text-muted-foreground">Exports and schedules.</TabsContent>
        </Tabs>
      ))}
    </div>
  );
}
