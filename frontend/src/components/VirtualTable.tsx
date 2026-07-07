import { useRef } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import { Box, Table, Text } from '@mantine/core';
import type { CsvRow } from '../types';

interface VirtualTableProps {
  headers: string[];
  rows: CsvRow[];
  maxHeight?: number;
  caption?: string;
}

export default function VirtualTable({
  headers,
  rows,
  maxHeight = 500,
  caption,
}: VirtualTableProps) {
  const tableContainerRef = useRef<HTMLDivElement>(null);

  const columnHelper = createColumnHelper<CsvRow>();

  const columns = headers.map((header) =>
    columnHelper.accessor((row) => row[header] ?? '', {
      id: header,
      header,
      cell: (info) => info.getValue(),
    }),
  );

  const table = useReactTable({
    data: rows,
    columns,
    getCoreRowModel: getCoreRowModel(),
  });

  const { rows: tableRows } = table.getRowModel();

  const rowVirtualizer = useVirtualizer({
    count: tableRows.length,
    getScrollElement: () => tableContainerRef.current,
    estimateSize: () => 40,
    overscan: 10,
  });

  const totalSize = rowVirtualizer.getTotalSize();
  const virtualRows = rowVirtualizer.getVirtualItems();

  return (
    <Box>
      {caption && (
        <Text size="sm" c="dimmed" mb="xs">
          {caption}
        </Text>
      )}
      <Box
        ref={tableContainerRef}
        style={{
          maxHeight,
          overflow: 'auto',
          border: '1px solid var(--mantine-color-default-border)',
          borderRadius: 'var(--mantine-radius-md)',
        }}
      >
        <Table
          striped
          highlightOnHover
          withTableBorder={false}
          withRowBorders
          style={{
            minWidth: headers.length * 150,
            borderCollapse: 'separate',
            borderSpacing: 0,
          }}
        >
          <thead
            style={{
              position: 'sticky',
              top: 0,
              zIndex: 1,
              backgroundColor: 'var(--mantine-color-body)',
            }}
          >
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    style={{
                      padding: '10px 12px',
                      fontWeight: 600,
                      fontSize: '13px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid var(--mantine-color-default-border)',
                      whiteSpace: 'nowrap',
                      position: 'sticky',
                      top: 0,
                      backgroundColor: 'var(--mantine-color-body)',
                    }}
                  >
                    {flexRender(header.column.columnDef.header, header.getContext())}
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody>
            {virtualRows.length === 0 && (
              <tr>
                <td colSpan={headers.length} style={{ textAlign: 'center', padding: 20 }}>
                  <Text c="dimmed">No data</Text>
                </td>
              </tr>
            )}
            {virtualRows.map((virtualRow) => {
              const row = tableRows[virtualRow.index];
              return (
                <tr
                  key={row.id}
                  style={{
                    height: `${virtualRow.size}px`,
                    transform: `translateY(${virtualRow.start - virtualRows[0].start}px)`,
                  }}
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      style={{
                        padding: '8px 12px',
                        fontSize: '14px',
                        maxWidth: 250,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              );
            })}
            {/* Spacer row to make the scrollbar work correctly */}
            {virtualRows.length > 0 && (
              <tr style={{ height: `${totalSize - (virtualRows[virtualRows.length - 1]?.end ?? 0)}px` }} />
            )}
          </tbody>
        </Table>
      </Box>
      <Text size="xs" c="dimmed" ta="right" mt={4}>
        {rows.length.toLocaleString()} rows · {headers.length} columns
      </Text>
    </Box>
  );
}
