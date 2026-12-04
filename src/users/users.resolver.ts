import { PaginationArgs } from '../common/dto/pagination.args.js';
import { ParseUUIDPipe, UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { CurrentUser } from '../auth/decorators/current-user.decorator.js';
import { Roles } from '../auth/decorators/roles.decorator.js';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard.js';
import { RolesGuard } from '../auth/guards/roles.guard.js';
import type { AuthenticatedUser } from '../auth/interfaces/jwt-payload.interface.js';
import { rejectNulls } from '../common/graphql/reject-nulls.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { MacrosResponseDto } from './dto/macros-response.dto.js';
import { UpdateMacrosDto } from './dto/update-macros.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { Role } from './enums/role.enum.js';
import { UsersService } from './users.service.js';

@Resolver(() => UserResponseDto)
@UseGuards(JwtAuthGuard, RolesGuard)
export class UsersResolver {
  constructor(private readonly usersService: UsersService) {}

  @Query(() => UserResponseDto, { description: 'El usuario autenticado' })
  me(@CurrentUser() user: AuthenticatedUser) {
    return this.usersService.findPublicById(user.id);
  }

  @Query(() => [UserResponseDto], {
    description: 'Lista de usuarios (cualquier usuario autenticado puede verla)',
  })
  users(@Args() page: PaginationArgs) {
    return this.usersService.findAll(page);
  }

  @Query(() => UserResponseDto, { description: 'Un usuario por id' })
  user(@Args('id', { type: () => ID }, ParseUUIDPipe) id: string) {
    return this.usersService.findPublicById(id);
  }

  @Mutation(() => UserResponseDto, { description: 'Crea un usuario con cualquier rol (solo ADMIN)' })
  @Roles(Role.ADMIN)
  createUser(@Args('input') input: CreateUserDto) {
    return this.usersService.createByAdmin(input);
  }

  @Mutation(() => UserResponseDto, {
    description:
      'Modifica email, contraseña y/o rol de un usuario (solo ADMIN). El rol propio no se puede cambiar. El nuevo rol aplica desde el siguiente login del usuario.',
  })
  @Roles(Role.ADMIN)
  updateUser(
    @CurrentUser() admin: AuthenticatedUser,
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
    @Args('input') input: UpdateUserDto,
  ) {
    return this.usersService.updateByAdmin(admin.id, id, rejectNulls(input));
  }

  @Mutation(() => Boolean, { description: 'Elimina un usuario y sus datos (solo ADMIN)' })
  @Roles(Role.ADMIN)
  async deleteUser(
    @CurrentUser() admin: AuthenticatedUser,
    @Args('id', { type: () => ID }, ParseUUIDPipe) id: string,
  ) {
    await this.usersService.removeByAdmin(admin.id, id);
    return true;
  }

  @Mutation(() => MacrosResponseDto, {
    description: 'Actualiza mis metas diarias de macros (parcial). Las 4 son necesarias para generar el plan.',
  })
  updateMyMacros(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: UpdateMacrosDto,
  ) {
    return this.usersService.updateMacros(user.id, rejectNulls(input));
  }
}
