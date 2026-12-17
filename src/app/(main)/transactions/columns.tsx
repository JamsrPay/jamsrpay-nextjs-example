"use client";

import { Chip } from "@jamsr-ui/react";
import { Transaction, TransactionStatus } from "@prisma/client";
import { type ColumnDef } from "@tanstack/react-table";

export type TypedColumnDef<T> = ColumnDef<T> & {
  accessorKey: keyof T;
};

export const columns: TypedColumnDef<Pick<Transaction, "id" | "amount" | "status" | "createdAt" | "updatedAt">>[] = [
  {
    accessorKey: "id",
    header: "Order ID",
  },
  {
    accessorKey: "amount",
    header: "Amount",
    accessorFn: (row) => `${row.amount} USD`,
  },
  {
    accessorKey: "status",
    header: "Status",
    size: 140,
    cell: ({ row: { original } }) => {
      const { status } = original;
      return (
        <Chip
          color={
            (status === TransactionStatus.COMPLETED && "success") ||
            (status === TransactionStatus.PENDING && "warning") ||
            "danger"
          }
        >
          {status}{" "}
        </Chip>
      );
    },
  },
  {
    accessorKey: "createdAt",
    header: "Created At",
    accessorFn: (row) => new Date(row.createdAt).toUTCString(),
  },
  {
    accessorKey: "updatedAt",
    header: "Last Processed",
    accessorFn: (row) => new Date(row.updatedAt).toUTCString(),
  },
];
