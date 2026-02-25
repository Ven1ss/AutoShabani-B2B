# Testing Guide

This project uses Vitest for unit and integration testing, and can be extended with Playwright for E2E testing.

## Setup

Tests are configured in `vitest.config.ts`. The test setup file is located at `src/test/setup.ts`.

## Running Tests

```bash
# Run all tests
npm run test

# Run tests in watch mode
npm run test:watch

# Run tests with coverage
npm run test:coverage
```

## Test Structure

- Unit tests: `src/**/__tests__/*.test.tsx` or `src/**/__tests__/*.test.ts`
- Integration tests: `src/**/__tests__/*.integration.test.tsx`
- Test utilities: `src/test/utils.tsx`

## Writing Tests

### Example Component Test

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@/test/utils';
import MyComponent from '../MyComponent';

describe('MyComponent', () => {
  it('renders correctly', () => {
    render(<MyComponent />);
    expect(screen.getByText('Hello')).toBeInTheDocument();
  });
});
```

### Example Hook Test

```typescript
import { describe, it, expect } from 'vitest';
import { renderHook } from '@testing-library/react';
import { useMyHook } from '../useMyHook';

describe('useMyHook', () => {
  it('returns expected value', () => {
    const { result } = renderHook(() => useMyHook());
    expect(result.current).toBeDefined();
  });
});
```

## E2E Testing (Future)

For E2E testing, consider using Playwright:

```bash
npm install -D @playwright/test
npx playwright install
```

Create `playwright.config.ts` and add E2E tests in `e2e/` directory.

## Coverage Goals

- Unit tests: 80%+ coverage for utility functions and hooks
- Component tests: Test critical user flows
- Integration tests: Test API interactions and data flow
