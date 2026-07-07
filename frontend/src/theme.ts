import { createTheme, virtualColor } from '@mantine/core';

export const theme = createTheme({
  primaryColor: 'violet',
  fontFamily: 'Inter, system-ui, -apple-system, sans-serif',
  defaultRadius: 'md',
  colors: {
    // A virtual color that switches between dark and light modes
    brand: virtualColor({
      name: 'brand',
      light: 'violet',
      dark: 'grape',
    }),
  },
  components: {
    Table: {
      defaultProps: {
        striped: true,
        highlightOnHover: true,
        withTableBorder: true,
        withColumnBorders: false,
      },
    },
    Paper: {
      defaultProps: {
        shadow: 'sm',
        p: 'lg',
        radius: 'md',
      },
    },
  },
});
