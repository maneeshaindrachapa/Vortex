import { Injectable } from '@angular/core';
import { Capacitor } from '@capacitor/core';
import { SplashScreen } from '@capacitor/splash-screen';
import { StatusBar, Style } from '@capacitor/status-bar';

@Injectable({ providedIn: 'root' })
export class PlatformLifecycleService {
  async initialize(): Promise<void> {
    if (!Capacitor.isNativePlatform()) {
      return;
    }

    const tasks: Promise<void>[] = [];
    if (Capacitor.isPluginAvailable('StatusBar')) {
      tasks.push(StatusBar.setStyle({ style: Style.Default }));
    }
    if (Capacitor.isPluginAvailable('SplashScreen')) {
      tasks.push(SplashScreen.hide());
    }

    await Promise.all(tasks);
  }
}
