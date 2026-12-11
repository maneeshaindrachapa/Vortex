import { beforeEach, afterEach, vi, beforeAll } from 'vitest';
import { TestBed } from '@angular/core/testing';
import { BrowserDynamicTestingModule, platformBrowserDynamicTesting } from '@angular/platform-browser-dynamic/testing';
import { ɵresolveComponentResources as resolveComponentResources } from '@angular/core';

/**
 * Global test setup for Vortex Ionic application
 * Configures mocks and test environment
 */

// Initialize TestBed - needed for Angular testing to work in Vitest
TestBed.initTestEnvironment(BrowserDynamicTestingModule, platformBrowserDynamicTesting());

// Resolve component resources (templates and stylesheets) for Vitest
// This allows components with templateUrl and styleUrl to work in jsdom environment
beforeAll(async () => {
  try {
    await resolveComponentResources(async (url: string) => {
      try {
        // Convert relative URLs to absolute file paths for Vitest
        // The url is typically relative like "./component.html"
        // We need to resolve it from the project root
        const fileUrl = url.startsWith('/') ? url : `/${url}`;
        const response = await fetch(new URL(`file://${process.cwd()}${fileUrl}`));
        if (!response.ok) {
          console.warn(`Resource not found: ${url} (${response.status})`);
          return '';
        }
        return response.text();
      } catch (error) {
        console.warn(`Failed to fetch resource ${url}:`, error instanceof Error ? error.message : error);
        return '';
      }
    });
  } catch (error) {
    console.warn('Error resolving component resources:', error instanceof Error ? error.message : error);
  }
});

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
