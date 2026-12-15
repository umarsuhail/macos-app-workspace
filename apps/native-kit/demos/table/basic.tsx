import { Badge } from "../../kit/badge";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "../../kit/table";

const invoices = [
  { id: "INV-001", customer: "Acme Inc.", status: "Paid", amount: "$1,250.00" },
  { id: "INV-002", customer: "Globex", status: "Pending", amount: "$480.00" },
  { id: "INV-003", customer: "Initech", status: "Paid", amount: "$2,100.00" },
  { id: "INV-004", customer: "Umbrella", status: "Overdue", amount: "$90.00" },
];

export default function TableDemo() {
  return (
    <Table variant="glass" className="min-w-[32rem]" containerClassName="max-w-2xl">
      <TableCaption>Invoices this month</TableCaption>
      <TableHeader>
        <TableRow>
          <TableHead>Invoice</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Amount</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {invoices.map((i) => (
          <TableRow key={i.id}>
            <TableCell className="font-medium">{i.id}</TableCell>
            <TableCell>{i.customer}</TableCell>
            <TableCell>
              <Badge variant={i.status === "Paid" ? "success" : i.status === "Pending" ? "soft" : "destructive"} dot>
                {i.status}
              </Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">{i.amount}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  );
}
