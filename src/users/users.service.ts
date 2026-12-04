import { PaginationArgs, toPage } from '../common/dto/pagination.args.js';
import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import bcrypt from 'bcryptjs';
import { Repository } from 'typeorm';
import { conflictOnUniqueViolation } from '../common/database/pg-errors.js';
import { CreateUserDto } from './dto/create-user.dto.js';
import { UpdateUserDto } from './dto/update-user.dto.js';
import { MacrosResponseDto } from './dto/macros-response.dto.js';
import { UpdateMacrosDto } from './dto/update-macros.dto.js';
import { UserResponseDto } from './dto/user-response.dto.js';
import { User } from './entities/user.entity.js';
import { Role } from './enums/role.enum.js';

const BCRYPT_ROUNDS = 10;
const EMAIL_TAKEN = 'El email ya está registrado';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User) private readonly usersRepository: Repository<User>,
  ) {}

  // Incluye password (que por defecto no se selecciona) para poder verificar el login
  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect(['user.password', 'user.twoFASecret'])
      .where('user.email = :email', { email })
      .getOne();
  }

  // Incluye twoFASecret (que por defecto no se selecciona)
  findByIdWithTwoFASecret(id: string): Promise<User | null> {
    return this.usersRepository
      .createQueryBuilder('user')
      .addSelect('user.twoFASecret')
      .where('user.id = :id', { id })
      .getOne();
  }

  async saveTwoFASecret(id: string, secret: string): Promise<void> {
    await this.usersRepository.update(id, { twoFASecret: secret });
  }

  async activateTwoFA(id: string): Promise<void> {
    await this.usersRepository.update(id, { twoFAEnabled: true });
  }

  // Actualiza solo las metas enviadas y devuelve las cuatro metas resultantes
  async updateMacros(
    id: string,
    dto: UpdateMacrosDto,
  ): Promise<MacrosResponseDto> {
    // El DTO puede traer las propiedades como undefined; solo se actualizan las enviadas
    const changes = Object.fromEntries(
      Object.entries(dto).filter(([, value]) => value !== undefined),
    );
    if (Object.keys(changes).length > 0) {
      await this.usersRepository.update(id, changes);
    }
    const user = await this.usersRepository.findOneByOrFail({ id });
    return {
      dailyCalories: user.dailyCalories,
      dailyProtein: user.dailyProtein,
      dailyCarbs: user.dailyCarbs,
      dailyFat: user.dailyFat,
    };
  }

  async findAll(page: PaginationArgs = {}): Promise<UserResponseDto[]> {
    const users = await this.usersRepository.find({
      order: { createdAt: 'ASC', email: 'ASC' },
      ...toPage(page),
    });
    return users.map(toUserResponse);
  }

  async changeRole(
    adminId: string,
    id: string,
    role: Role,
  ): Promise<UserResponseDto> {
    // Si el admin pudiera quitarse el rol, el sistema podría quedarse sin administradores
    if (id === adminId) {
      throw new BadRequestException('No puedes cambiar tu propio rol');
    }
    const user = await this.usersRepository.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    if (user.role !== role) {
      await this.usersRepository.update(id, { role });
    }
    return toUserResponse({ ...user, role });
  }

  async findPublicById(id: string): Promise<UserResponseDto> {
    const user = await this.usersRepository.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');
    return toUserResponse(user);
  }

  // Alta de usuarios por el superadmin: puede asignar cualquier rol
  async createByAdmin(dto: CreateUserDto): Promise<UserResponseDto> {
    if (await this.findByEmail(dto.email)) throw new ConflictException(EMAIL_TAKEN);
    const password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = await conflictOnUniqueViolation(
      () =>
        this.usersRepository.save(
          this.usersRepository.create({
            email: dto.email,
            password,
            role: dto.role ?? Role.USER,
          }),
        ),
      EMAIL_TAKEN,
    );
    return toUserResponse(user);
  }

  // Actualización parcial por el superadmin (email, contraseña y/o rol)
  async updateByAdmin(
    adminId: string,
    id: string,
    dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    const user = await this.usersRepository.findOneBy({ id });
    if (!user) throw new NotFoundException('Usuario no encontrado');

    if (dto.role !== undefined && id === adminId && dto.role !== user.role) {
      throw new BadRequestException('No puedes cambiar tu propio rol');
    }
    if (dto.email !== undefined && dto.email !== user.email) {
      if (await this.findByEmail(dto.email)) throw new ConflictException(EMAIL_TAKEN);
    }

    const changes: Partial<User> = {};
    if (dto.email !== undefined) changes.email = dto.email;
    if (dto.role !== undefined) changes.role = dto.role;
    if (dto.password !== undefined) {
      changes.password = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    }
    if (Object.keys(changes).length > 0) {
      await conflictOnUniqueViolation(
        () => this.usersRepository.update(id, changes),
        EMAIL_TAKEN,
      );
    }
    return toUserResponse({ ...user, ...changes });
  }

  // Borra al usuario y, por CASCADE, su nevera y sus planes
  async removeByAdmin(adminId: string, id: string): Promise<void> {
    if (id === adminId) {
      throw new BadRequestException('No puedes eliminar tu propio usuario');
    }
    const result = await this.usersRepository.delete(id);
    if (!result.affected) throw new NotFoundException('Usuario no encontrado');
  }

  findByEmail(email: string): Promise<User | null> {
    return this.usersRepository.findOneBy({ email });
  }

  findById(id: string): Promise<User | null> {
    return this.usersRepository.findOneBy({ id });
  }

  create(data: Pick<User, 'email' | 'password'>): Promise<User> {
    return this.usersRepository.save(this.usersRepository.create(data));
  }
}

// Arma la respuesta campo por campo para no exponer password, twoFASecret ni las metas
function toUserResponse(user: User): UserResponseDto {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    twoFAEnabled: user.twoFAEnabled,
    createdAt: user.createdAt,
  };
}
