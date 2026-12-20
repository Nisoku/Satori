---
type: concept
title: Satori
description: "Observable event logging library for JavaScript and TypeScript"
source: "https://nisoku.org/Satori/docs/"
path: /
updated: 2026-12-20
okf:
  generated_by: "@docmd/plugin-okf"
  generated_at: "2026-12-20T09:20:35.519Z"
---
---
title: "Satori"
description: "Observable event logging library for JavaScript and TypeScript"
---

**Satori** is an observable event logging library for JavaScript/TypeScript. It provides structured logging with advanced features like state watching, causal linking, filtering, rate limiting, and persistence.

::: callout tip
Satori means "awakening" or "understanding" in Japanese: the moment of sudden enlightenment. This library helps you achieve that clarity in your application's behavior.
:::

## Features

::: card Zero Configuration
Get started instantly with sensible defaults. No complex setup required.
:::

::: card State Watching
Automatically detect and log state changes with minimal code.
:::

::: card Causal Linking
Trace cause-and-effect relationships between events.
:::

::: card Advanced Filtering
Query events by level, scope, tags, time range, and more.
:::

## Quick Example

```typescript
import { createSatori } from '@nisoku/satori';

const satori = createSatori();
const logger = satori.createLogger('myApp');

// Basic logging
logger.info('User logged in', { 
  tags: ['auth'],
  state: { userId: '123' }
});

// Watch for state changes
const store = { count: 0 };
logger.watch(() => store.count, 'counter');
store.count++;  // Automatically logs the change

// Subscribe to events
satori.bus.subscribe((event) => {
  console.log(`[${event.level}] ${event.message}`);
});
```

## Installation

```bash
npm install @nisoku/satori
```

Satori is available on [NPM](https://www.npmjs.com/package/@nisoku/satori)!

## Next Steps

- [Interactive Demo](https://nisoku.org/Satori/demo/): Try Satori in your browser
- [Quick Start](./getting-started/quickstart): Get up and running in minutes
- [Configuration](./getting-started/configuration): Customize Satori for your needs
- [API Reference](./api/): Complete API documentation
- [Examples](./guide/examples): Real-world usage patterns
