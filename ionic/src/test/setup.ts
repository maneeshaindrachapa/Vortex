import { beforeEach, afterEach, vi, beforeAll } from 'vitest';
import { TestBed } from '@angular/core/testing';

/**
 * Global test setup for Vortex Ionic application
 * Configures mocks and test environment
 */

// Initialize Angular TestBed environment once before all tests
// Use jsdom environment only - don't load full browser modules
let testBedInitialized = false;
beforeAll(async () => {
  if (!testBedInitialized) {
    // For jsdom environment, initialize without browser dynamic module
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    TestBed.initTestEnvironment(undefined as any, undefined as any, {
      teardown: { destroyAfterEach: true }
    });
    testBedInitialized = true;
  }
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

// Suppress console errors during tests (optional - comment out for debugging)
const originalError = console.error;
beforeEach(() => {
  console.error = vi.fn();
});

afterEach(() => {
  console.error = originalError;
  vi.clearAllMocks();
});
