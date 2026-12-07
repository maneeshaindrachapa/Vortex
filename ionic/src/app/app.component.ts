import { Component, inject, OnInit } from '@angular/core';
import { IonApp, IonRouterOutlet } from '@ionic/angular';
import { PlatformLifecycleService } from './platform-lifecycle.service';

@Component({
  imports: [IonApp, IonRouterOutlet],
  selector: 'app-root',
  styleUrl: './app.component.scss',
  templateUrl: './app.component.html',
})
export class AppComponent implements OnInit {
  private readonly platformLifecycle = inject(PlatformLifecycleService);

  ngOnInit(): void {
    void this.platformLifecycle.initialize();
  }
}
