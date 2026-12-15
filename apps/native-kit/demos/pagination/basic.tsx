"use client";
import { useState } from "react";
import { Pagination } from "../../kit/pagination";

export default function PaginationDemo() {
  const [a, setA] = useState(5);
  const [b, setB] = useState(2);
  return (
    <div className="grid justify-items-center gap-6">
      <Pagination page={a} totalPages={20} onPageChange={setA} />
      <Pagination page={b} totalPages={8} onPageChange={setB} variant="gradient" />
    </div>
  );
}
