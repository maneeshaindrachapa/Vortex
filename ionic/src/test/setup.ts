import { beforeEach, afterEach, vi, beforeAll } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { ɵresolveComponentResources as resolveComponentResources } from '@angular/core';

// Only import Node modules in Vitest environment
// @ts-expect-error - only used in Vitest, not in browser build
let fs: Record<string, unknown>;
// @ts-expect-error - only used in Vitest, not in browser build
let path: Record<string, unknown>;
// @ts-expect-error - process exists in Node.js environment
if (typeof process !== 'undefined' && process.env.VITEST) {
  // @ts-expect-error - require is available in Node.js
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  fs = require('fs');
  // @ts-expect-error - require is available in Node.js
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  path = require('path');
}

/**
 * Global test setup for Vortex Ionic application
 * Configures mocks and test environment
 */

// Preemptively import all route components so their templates can be resolved
// This ensures lazy-loaded routes have their templates available during testing
async function preloadRouteComponents() {
  try {
    // Import all components used in app routes
    await Promise.all([
      import('@features/auth/presentation/login/login'),
      import('@features/auth/presentation/sign-up/sign-up'),
      import('@features/auth/presentation/forget-password/forget-password'),
      import('@features/profile/presentation/password-change/password-change'),
      import('@features/common/presentation/contact-us/contact-us'),
      import('@features/admin/presentation/admin/admin'),
      import('@features/employee/presentation/manager-home/manager-home'),
      import('@features/employee/presentation/employee-home/employee-home'),
      import('@features/employee/presentation/add-employees/add-employees'),
      import('@features/ballot/presentation/create-voting-ballot/create-voting-ballot'),
      import('@features/ballot/presentation/voting/voting'),
      import('@features/ballot/presentation/results/results'),
      import('@features/profile/presentation/edit-profile/edit-profile'),
      import('@features/common/presentation/confirm-user/confirm-user'),
      import('@features/common/presentation/menubar/menubar'),
    ]);
  } catch (error) {
    console.warn('Warning: could not preload all route components:', error instanceof Error ? error.message : error);
  }
}

// Initialize TestBed - needed for Angular testing to work in Vitest
TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());

// Resolve component resources (templates and stylesheets) for Vitest
// This allows components with templateUrl and styleUrl to work in jsdom environment
beforeAll(async () => {
  // Only run component preloading in test environment
  // @ts-expect-error - process exists in Node.js environment
  if (typeof process !== 'undefined' && process.env.VITEST) {
    // Preload all route components first
    await preloadRouteComponents();
    
    try {
      await resolveComponentResources(async (url: string) => {
        try {
          // The URL passed to resolveComponentResources is relative like "./results.html"
          // We need to find the actual file by searching up the directory tree
          // Start by trying common patterns
          // @ts-expect-error - process exists in Node.js environment
          const baseDir = process.cwd();
          // @ts-expect-error - path module is imported in Node.js environment
          const srcDir = (path as Record<string, (arg: string, arg2: string) => string>).join(baseDir, 'src');
          
          // Try to read the file from common patterns
          // @ts-expect-error - fs module is imported in Node.js environment
          const patterns = [
            (path as Record<string, (arg: string, arg2: string) => string>).join(srcDir, url.replace(/^\.\//, '')), // src/results.html
            ...findAllFilesNamed(srcDir, (path as Record<string, (arg: string) => string>).basename(url)), // Find by filename recursively
          ].filter((p: string) => (fs as Record<string, (arg: string) => boolean>).existsSync(p))[0];
          
          if (!patterns) {
            console.debug(`Could not find resource: ${url}`);
            return '';
          }
          
          // @ts-expect-error - fs module is imported in Node.js environment
          return (fs as Record<string, (arg: string, arg2: string) => string>).readFileSync(patterns, 'utf-8');
        } catch (error) {
          const errorMsg = error instanceof Error ? error.message : String(error);
          console.debug(`Failed to load resource ${url}: ${errorMsg}`);
          return '';
        }
      });
    } catch (error) {
      console.warn('Error resolving component resources:', error instanceof Error ? error.message : error);
    }
  }
});

// Helper to find all files with a given name in a directory tree
function findAllFilesNamed(dir: string, fileName: string, maxDepth = 5, currentDepth = 0): string[] {
  if (currentDepth >= maxDepth) return [];
  
  const results: string[] = [];
  try {
    const entries = fs.readdirSync(dir, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory() && !entry.name.startsWith('.') && entry.name !== 'node_modules') {
        results.push(...findAllFilesNamed(fullPath, fileName, maxDepth, currentDepth + 1));
      } else if (entry.isFile() && entry.name === fileName) {
        results.push(fullPath);
      }
    }
  } catch {
    // Ignore errors traversing directories
  }
  return results;
}

// Mock localStorage
const localStorageMock: Storage = {
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(() => null),
};

Object.defineProperty(window, 'localStorage', {
  value: localStorageMock,
  writable: true,
});

// Mock sessionStorage
const sessionStorageMock: Storage = {
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
  length: 0,
  key: vi.fn(() => null),
};

Object.defineProperty(window, 'sessionStorage', {
  value: sessionStorageMock,
  writable: true,
});

// Mock window.navigator.geolocation
Object.defineProperty(window, 'navigator', {
  value: {
    geolocation: {
      getCurrentPosition: vi.fn((cb) => cb({ coords: { latitude: 0, longitude: 0 } })),
      watchPosition: vi.fn(),
      clearWatch: vi.fn(),
    },
    language: 'en',
    platform: 'MacIntel',
    userAgent: 'MockBrowser',
  },
  writable: true,
});

// Suppress console errors during tests
const originalError = console.error;
beforeEach(() => {
  console.error = vi.fn();
});

afterEach(() => {
  console.error = originalError;
  vi.clearAllMocks();
});
