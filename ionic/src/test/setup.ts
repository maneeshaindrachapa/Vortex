import { beforeEach, afterEach, vi, beforeAll } from 'vitest';
import { TestBed, getTestBed } from '@angular/core/testing';
import { ɵresolveComponentResources as resolveComponentResources } from '@angular/core';

/**
 * Global test setup for Vortex Ionic application
 * Configures mocks and test environment
 */

// Initialize TestBed for Vitest+jsdom environment
// Must be done once, before any tests run
beforeAll(() => {
  // Vitest doesn't require TestBed.initTestEnvironment() to be called explicitly
  // but if tests try to configure TestBed and it hasn't been initialized, it will complain
  // We use a simple initialization that doesn't require browser dynamic module
  TestBed.resetTestingModule();
});

// Mock localStorage
const localStorageMock: Storage = {
  getItem: vi.fn(),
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
  getItem: vi.fn(),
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

// Resolve component resources (templates and stylesheets) for Vitest
// This allows components with templateUrl and styleUrl to work in jsdom environment
beforeAll(async () => {
  try {
    await resolveComponentResources(async (url: string) => {
      try {
        const response = await fetch(url);
        if (!response.ok) {
          // Don't throw for missing resources - component tests may not load all assets
          console.warn(`Resource not found: ${url} (${response.status})`);
          return '';
        }
        return response.text();
      } catch (error) {
        // Silently continue if fetch fails (e.g., in jsdom with file: URLs)
        console.warn(`Failed to fetch resource ${url}:`, error instanceof Error ? error.message : error);
        return '';
      }
    });
  } catch (error) {
    // Log but don't fail - resolveComponentResources may not be needed for all tests
    console.warn('Error resolving component resources:', error instanceof Error ? error.message : error);
  }
});

// Suppress console errors during tests (optional - comment out for debugging)
const originalError = console.error;
beforeEach(() => {
  console.error = vi.fn();
});

afterEach(() => {
  console.error = originalError;
  vi.clearAllMocks();
});
