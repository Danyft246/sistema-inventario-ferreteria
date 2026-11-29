import { EntityTable } from '../../shared/components/entity-table/entity-table';
import { PageConfig } from '../../core/models/inventory.model';
import { Component } from '@angular/core';
@Component({
  selector: 'app-users',
  standalone: true,
  imports: [EntityTable],
  templateUrl: './users.html',
  styleUrl: './users.scss',
})
export class Users {
  config: PageConfig = {
    entity: 'users',
    title: 'Usuarios y permisos',
    description: 'Crea cuentas de encargados, controla su acceso y cambia sus contraseñas.',
    singular: 'usuario',
    columns: [
      { key: 'name', label: 'Nombre' },
      { key: 'username', label: 'Usuario' },
      { key: 'roleLabel', label: 'Rol' },
      { key: 'date', label: 'Creación' },
      { key: 'status', label: 'Estado' },
    ],
  };
}
