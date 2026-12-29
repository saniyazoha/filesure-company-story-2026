# filesure-company-story

FileSure Company Story Dashboard — a take-home internship project ("A Company's Story") built with React, Vite, JavaScript, and CSS to turn company filings into a clear, responsive business intelligence dashboard.

## Status

Project structure initialized. No filings data has been added and the dashboard UI has not been built yet.

## Project Structure

```text
public/
  filings.json       # Placeholder for raw company filings data
src/
  components/        # UI components (to be added)
  utils/
    normalize.js     # Raw filing normalization helpers
    validate.js      # Data validation helpers
    story.js         # Narrative and insight generation helpers
  App.jsx            # Root application component
  App.css            # Application styles
  main.jsx           # React entry point
ai-chats/
  README.md          # Notes on AI-assisted development logs
index.html           # Vite HTML entry point
package.json         # Project metadata and scripts
vite.config.js       # Vite configuration
.gitignore           # Git ignore rules
```

## Getting Started

Install dependencies:

```bash
npm install
```

Start the development server:

```bash
npm run dev
```

Build for production:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```
