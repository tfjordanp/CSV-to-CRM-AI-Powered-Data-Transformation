# CSV → CRM Frontend

Interactive web UI for the CSV-to-CRM transformation pipeline. Built with React, Mantine, Vite, and TanStack Table.

## Features

- **Drag-and-drop CSV upload** with file type validation
- **Virtualized table preview** — handles 100k+ rows with smooth scrolling
- **4-step workflow** — Upload → Preview → Processing → Result
- **Dark mode toggle** with system preference detection
- **Fully responsive** — adapts from 320px phones to ultrawide monitors
- **Real-time progress** during AI transformation

## Tech Stack

- [React 19](https://react.dev/)
- [Mantine 9](https://mantine.dev/) — UI component library
- [Vite 8](https://vitejs.dev/) — Build tool
- [TanStack Table 8](https://tanstack.com/table) — Headless table with virtualization
- [TanStack Virtual 3](https://tanstack.com/virtual) — Row virtualization
- [PapaParse](https://www.papaparse.com/) — CSV parsing
- [react-dropzone](https://react-dropzone.js.org/) — File upload
- [Tabler Icons](https://tabler-icons.io/) — Icon set

## Development

```bash
# Install dependencies
npm install

# Start dev server (port 5173)
npm run dev

# Build for production
npm run build

# Preview production build
npm run preview
```

## Environment

| Variable | Default | Description |
|----------|---------|-------------|
| `VITE_API_BASE` | `http://localhost:3000` | Backend API URL |

Copy `frontend/.env.example` to `frontend/.env` to customize.

## Responsive Breakpoints

| Range | Behavior |
|-------|----------|
| ≤480px | Compact layout, stacked cards, full-width buttons, cell wrapping |
| 481–640px | Reduced padding, smaller table heights |
| 641–1439px | Standard desktop layout |
| ≥1440px | Scaled-up UI with wider columns, larger fonts, more spacing |



IMPROVEMENTS:
- Manipulate CSV files in streaming fashion inorder to deal with huge CSV files that cannot properly fit in memory.
