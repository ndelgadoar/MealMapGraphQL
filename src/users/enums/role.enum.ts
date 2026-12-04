import { registerEnumType } from '@nestjs/graphql';

// ADMIN es el "superadmin" del taller: gestiona usuarios y el catálogo. USER es el usuario regular.
export enum Role {
  ADMIN = 'ADMIN',
  USER = 'USER',
}

registerEnumType(Role, { name: 'Role', description: 'Rol del usuario' });
