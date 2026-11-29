import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { webcrypto } from 'node:crypto';
import { routes } from './app.routes';
import { AuthService } from './core/services/auth.service';
import { InventoryService } from './core/services/inventory.service';

describe('Navegación después de organizar core y shared', () => {
  beforeEach(() => {
    vi.stubGlobal('crypto', webcrypto);
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter(routes)] });
  });

  it('redirige al login cuando se abre directamente una página sin sesión', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/productos');
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(harness.routeNativeElement?.textContent).toContain('Bienvenido');
  });

  it('carga todas las páginas del administrador y sus componentes compartidos', async () => {
    await TestBed.inject(AuthService).login('administrador', '12345678');
    const harness = await RouterTestingHarness.create();
    const pages = [
      ['/panel', 'Panel principal'],
      ['/productos', 'Productos'],
      ['/categorias', 'Categorías'],
      ['/proveedores', 'Proveedores'],
      ['/movimientos', 'Movimientos'],
      ['/usuarios', 'Usuarios y permisos'],
      ['/auditoria', 'Auditoría'],
      ['/perfil', 'Mi perfil'],
    ];
    for (const [url, title] of pages) {
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Router).url).toBe(url);
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe(title);
      expect(harness.routeNativeElement?.querySelector('app-sidebar')).not.toBeNull();
      expect(harness.routeNativeElement?.querySelector('app-navbar')).not.toBeNull();
      expect(harness.routeNativeElement?.querySelector('app-navbar .title strong')?.textContent).toBe(
        url === '/movimientos' ? 'Movimientos e historial' : title,
      );
    }
  });

  it('protege rutas administrativas y oculta sus enlaces al encargado', async () => {
    const auth = TestBed.inject(AuthService);
    await auth.login('administrador', '12345678');
    await TestBed.inject(InventoryService).save('users', {
      id: 0,
      name: 'Encargado de prueba',
      username: 'encargado',
      password: 'abcdefgh',
      passwordConfirm: 'abcdefgh',
      role: 'ENCARGADO',
      active: true,
    });
    auth.logout();
    await auth.login('encargado', 'abcdefgh');
    const harness = await RouterTestingHarness.create();
    for (const url of ['/usuarios', '/proveedores', '/auditoria']) {
      await harness.navigateByUrl(url);
      expect(TestBed.inject(Router).url).toBe('/panel');
    }
    expect(harness.routeNativeElement?.querySelector('a[href="/usuarios"]')).toBeNull();
    await harness.navigateByUrl('/movimientos');
    expect(TestBed.inject(Router).url).toBe('/movimientos');
  });

  it('muestra la página 404 para una dirección inexistente', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/ruta-inexistente');
    expect(harness.routeNativeElement?.textContent).toContain('Página no encontrada');
  });
});
