import { useRef, useMemo } from 'react';
import { useVirtualizer } from '@tanstack/react-virtual';
import {
  useReactTable,
  getCoreRowModel,
  flexRender,
  createColumnHelper,
} from '@tanstack/react-table';
import { Box, Table, Text, useMantineTheme } from '@mantine/core';
import { useMediaQuery } from '@mantine/hooks';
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
  const theme = useMantineTheme();
  const isLargeScreen = useMediaQuery('(min-width: 1440px)');
  const isSmallScreen = useMediaQuery('(max-width: 640px)');
  const isTinyScreen = useMediaQuery('(max-width: 480px)');

  const columnHelper = createColumnHelper<CsvRow>();

  // Responsive column widths: wider on large screens, narrower on small
  const columnSize = useMemo(() => {
    if (isTinyScreen) return 140;
    if (isSmallScreen) return 180;
    if (isLargeScreen) return 260;
    return 200;
  }, [isSmallScreen, isTinyScreen, isLargeScreen]);

  const columns = useMemo(
    () =>
      headers.map((header) =>
        columnHelper.accessor((row) => row[header] ?? '', {
          id: header,
          header,
          cell: (info) => info.getValue(),
          size: columnSize,
          minSize: isTinyScreen ? 100 : isLargeScreen ? 160 : 120,
        }),
      ),
    [headers, columnSize, isTinyScreen, isLargeScreen],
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
    estimateSize: () => {
      if (isTinyScreen) return 48;
      if (isLargeScreen) return 52;
      return 40;
    },
    overscan: isSmallScreen ? 5 : isLargeScreen ? 20 : 10,
  });

  const totalSize = rowVirtualizer.getTotalSize();
  const virtualRows = rowVirtualizer.getVirtualItems();

  // Compute total width from column sizing
  const totalWidth = useMemo(() => {
    const headerGroups = table.getHeaderGroups();
    if (headerGroups.length === 0) return columns.length * columnSize;
    return headerGroups[0].headers.reduce((sum, header) => sum + header.getSize(), 0);
  }, [table, columns.length, columnSize]);

  return (
    <Box>
      {caption && (
        <Text size={isLargeScreen ? 'md' : 'sm'} c="dimmed" mb="xs">
          {caption}
        </Text>
      )}
      <Box
        ref={tableContainerRef}
        className="table-scroll-container"
        style={{
          maxHeight,
          overflow: 'auto',
          border: '1px solid var(--mantine-color-default-border)',
          borderRadius: 'var(--mantine-radius-md)',
          width: '100%',
        }}
      >
        <Table
          striped
          highlightOnHover
          withTableBorder={false}
          withRowBorders
          style={{
            minWidth: isTinyScreen ? Math.min(totalWidth, 320) : totalWidth,
            width: isTinyScreen ? '100%' : 'auto',
            borderCollapse: 'separate',
            borderSpacing: 0,
            tableLayout: isTinyScreen ? 'auto' : 'fixed',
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
                      padding: isTinyScreen ? '8px 8px' : isLargeScreen ? '14px 16px' : '10px 12px',
                      fontWeight: 600,
                      fontSize: isTinyScreen ? '11px' : isLargeScreen ? '15px' : '13px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                      borderBottom: '2px solid var(--mantine-color-default-border)',
                      whiteSpace: isTinyScreen ? 'normal' : 'nowrap',
                      wordBreak: isTinyScreen ? 'break-word' : 'normal',
                      position: 'sticky',
                      top: 0,
                      backgroundColor: 'var(--mantine-color-body)',
                      width: header.column.getSize(),
                      minWidth: header.column.columnDef.minSize,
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
                      className="table-cell"
                      style={{
                        padding: isTinyScreen ? '6px 8px' : isLargeScreen ? '12px 16px' : '8px 12px',
                        fontSize: isTinyScreen ? '12px' : isLargeScreen ? '15px' : '14px',
                        maxWidth: isTinyScreen ? 200 : isLargeScreen ? 400 : 300,
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: isTinyScreen ? 'normal' : 'nowrap',
                        wordBreak: isTinyScreen ? 'break-word' : 'normal',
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
              <tr
                style={{
                  height: `${totalSize - (virtualRows[virtualRows.length - 1]?.end ?? 0)}px`,
                }}
              />
            )}
          </tbody>
        </Table>
      </Box>
      <Text size={isLargeScreen ? 'sm' : 'xs'} c="dimmed" ta="right" mt={4}>
        {rows.length.toLocaleString()} rows · {headers.length} columns
      </Text>
    </Box>
  );
}
