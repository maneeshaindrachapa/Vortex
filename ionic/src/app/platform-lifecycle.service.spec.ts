import { Capacitor } from '@capacitor/core';
import { TestBed } from '@angular/core/testing';
import { vi, describe, it, beforeEach, afterEach, expect } from 'vitest';
import { PlatformLifecycleService } from './platform-lifecycle.service';

const { setStyle, hideSplash } = vi.hoisted(() => ({
  setStyle: vi.fn(),
  hideSplash: vi.fn(),
}));

vi.mock('@capacitor/status-bar', () => ({
  StatusBar: { setStyle },
  Style: { Default: 'DEFAULT' },
}));

vi.mock('@capacitor/splash-screen', () => ({
  SplashScreen: { hide: hideSplash },
}));

describe('PlatformLifecycleService', () => {
  let service: PlatformLifecycleService;

  beforeEach(async () => {
    // For root-provided services, configureTestingModule might be empty
    // but TestBed still needs to be reset between tests
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [PlatformLifecycleService],
    });
    service = TestBed.inject(PlatformLifecycleService);
    setStyle.mockReset().mockResolvedValue(undefined);
    hideSplash.mockReset().mockResolvedValue(undefined);
  });

  afterEach(() => vi.restoreAllMocks());

  it('does not call native plugins in the browser', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(false);
    const pluginAvailability = vi.spyOn(Capacitor, 'isPluginAvailable');

    await service.initialize();

    expect(pluginAvailability).not.toHaveBeenCalled();
    expect(setStyle).not.toHaveBeenCalled();
    expect(hideSplash).not.toHaveBeenCalled();
  });

  it('sets the status bar and hides the splash screen when native plugins are available', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'isPluginAvailable').mockReturnValue(true);

    await service.initialize();

    expect(setStyle).toHaveBeenCalledOnce();
    expect(hideSplash).toHaveBeenCalledOnce();
    expect(setStyle).toHaveBeenCalledWith({ style: 'DEFAULT' });
  });

  it('skips unavailable native plugins without breaking startup', async () => {
    vi.spyOn(Capacitor, 'isNativePlatform').mockReturnValue(true);
    vi.spyOn(Capacitor, 'isPluginAvailable').mockReturnValue(false);

    await expect(service.initialize()).resolves.toBeUndefined();

    expect(setStyle).not.toHaveBeenCalled();
    expect(hideSplash).not.toHaveBeenCalled();
  });
});
