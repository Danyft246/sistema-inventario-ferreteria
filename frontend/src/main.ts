import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { bootstrapApplication } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { routes } from './app/app.routes';
import { sessionInterceptor } from './app/core/interceptors/session.interceptor';
import { AppComponent } from './app/shell/app.component';

bootstrapApplication(AppComponent, {
  providers: [provideRouter(routes), provideHttpClient(withInterceptors([sessionInterceptor]))],
}).catch(console.error);

