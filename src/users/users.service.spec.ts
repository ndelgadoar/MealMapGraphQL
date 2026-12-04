import { BadRequestException, ConflictException, NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { UpdateMacrosDto } from './dto/update-macros.dto.js';
import { User } from './entities/user.entity.js';
import { Role } from './enums/role.enum.js';
import { UsersService } from './users.service.js';

describe('UsersService.updateMacros', () => {
  let service: UsersService;

  const usersRepository = {
    update: vi.fn(),
    findOneByOrFail: vi.fn(),
  };

  const storedUser = {
    id: 'user-1',
    email: 'ana@example.com',
    dailyCalories: 2000,
    dailyProtein: 150,
    dailyCarbs: null,
    dailyFat: null,
  };

  // Como llega del ValidationPipe: las propiedades no enviadas existen con valor undefined
  const buildDto = (values: Partial<UpdateMacrosDto>): UpdateMacrosDto =>
    Object.assign(new UpdateMacrosDto(), {
      dailyCalories: undefined,
      dailyProtein: undefined,
      dailyCarbs: undefined,
      dailyFat: undefined,
      ...values,
    });

  beforeEach(async () => {
    vi.resetAllMocks();
    usersRepository.findOneByOrFail.mockResolvedValue(storedUser);

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  it('actualiza solo las metas enviadas', async () => {
    await service.updateMacros(
      'user-1',
      buildDto({ dailyCalories: 2000, dailyProtein: 150 }),
    );

    expect(usersRepository.update).toHaveBeenCalledWith('user-1', {
      dailyCalories: 2000,
      dailyProtein: 150,
    });
  });

  it('no toca la base si no se envió ninguna meta', async () => {
    await service.updateMacros('user-1', buildDto({}));

    expect(usersRepository.update).not.toHaveBeenCalled();
  });

  it('guarda una meta en 0 (no la confunde con "no enviada")', async () => {
    await service.updateMacros('user-1', buildDto({ dailyFat: 0 }));

    expect(usersRepository.update).toHaveBeenCalledWith('user-1', {
      dailyFat: 0,
    });
  });

  it('devuelve las 4 metas, con null en las que aún no están configuradas', async () => {
    const result = await service.updateMacros(
      'user-1',
      buildDto({ dailyCalories: 2000 }),
    );

    expect(result).toEqual({
      dailyCalories: 2000,
      dailyProtein: 150,
      dailyCarbs: null,
      dailyFat: null,
    });
  });

  it('no expone otros datos del usuario como el email', async () => {
    const result = await service.updateMacros(
      'user-1',
      buildDto({ dailyCalories: 2000 }),
    );

    expect(result).not.toHaveProperty('email');
    expect(result).not.toHaveProperty('id');
  });
});

describe('UsersService: administración de roles', () => {
  let service: UsersService;

  const usersRepository = {
    find: vi.fn(),
    findOneBy: vi.fn(),
    update: vi.fn(),
  };

  const createdAt = new Date('2026-10-01T12:00:00.000Z');

  // Como lo devuelve TypeORM: password y twoFASecret no se seleccionan, pero el resto sí
  const storedUser = {
    id: 'user-1',
    email: 'ana@example.com',
    role: Role.USER,
    twoFAEnabled: false,
    dailyCalories: 2000,
    dailyProtein: null,
    dailyCarbs: null,
    dailyFat: null,
    createdAt,
  };

  beforeEach(async () => {
    vi.resetAllMocks();

    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  describe('findAll', () => {
    it('lista los usuarios por fecha de creación con solo los datos públicos', async () => {
      usersRepository.find.mockResolvedValue([
        { ...storedUser, password: 'hash', twoFASecret: 'secreto' },
      ]);

      const result = await service.findAll();

      expect(usersRepository.find).toHaveBeenCalledWith({
        order: { createdAt: 'ASC', email: 'ASC' },
      });
      expect(result).toEqual([
        {
          id: 'user-1',
          email: 'ana@example.com',
          role: Role.USER,
          twoFAEnabled: false,
          createdAt,
        },
      ]);
    });
  });

  describe('changeRole', () => {
    it('cambia el rol y devuelve el usuario con el rol nuevo', async () => {
      usersRepository.findOneBy.mockResolvedValue({ ...storedUser });

      const result = await service.changeRole('admin-1', 'user-1', Role.ADMIN);

      expect(usersRepository.update).toHaveBeenCalledWith('user-1', {
        role: Role.ADMIN,
      });
      expect(result).toEqual({
        id: 'user-1',
        email: 'ana@example.com',
        role: Role.ADMIN,
        twoFAEnabled: false,
        createdAt,
      });
    });

    it('con el mismo rol no toca la base y devuelve el usuario (idempotente)', async () => {
      usersRepository.findOneBy.mockResolvedValue({ ...storedUser });

      const result = await service.changeRole('admin-1', 'user-1', Role.USER);

      expect(usersRepository.update).not.toHaveBeenCalled();
      expect(result.role).toBe(Role.USER);
    });

    it('responde 404 si el usuario no existe', async () => {
      usersRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.changeRole('admin-1', 'missing', Role.ADMIN),
      ).rejects.toThrow(new NotFoundException('Usuario no encontrado'));
      expect(usersRepository.update).not.toHaveBeenCalled();
    });

    it('responde 400 si el admin intenta cambiar su propio rol', async () => {
      await expect(
        service.changeRole('admin-1', 'admin-1', Role.USER),
      ).rejects.toThrow(BadRequestException);
      expect(usersRepository.findOneBy).not.toHaveBeenCalled();
      expect(usersRepository.update).not.toHaveBeenCalled();
    });
  });
});

describe('UsersService - gestión de usuarios por el superadmin', () => {
  let service: UsersService;

  const usersRepository = {
    findOneBy: vi.fn(),
    findOneByOrFail: vi.fn(),
    create: vi.fn((data: object) => data),
    save: vi.fn((data: object) => Promise.resolve({ id: 'new-1', createdAt: new Date(), twoFAEnabled: false, ...data })),
    update: vi.fn(),
    delete: vi.fn(),
  };

  const stored = {
    id: 'user-2',
    email: 'otro@example.com',
    role: Role.USER,
    twoFAEnabled: false,
    createdAt: new Date('2026-01-01'),
  };

  beforeEach(async () => {
    vi.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: usersRepository },
      ],
    }).compile();
    service = moduleRef.get(UsersService);
  });

  describe('createByAdmin', () => {
    it('crea el usuario con el rol pedido y la contraseña cifrada', async () => {
      usersRepository.findOneBy.mockResolvedValue(null);

      const result = await service.createByAdmin({
        email: 'nuevo@example.com',
        password: 'Secreta123',
        role: Role.ADMIN,
      });

      const [created] = usersRepository.create.mock.calls[0] as [
        { password: string },
      ];
      expect(created.password).not.toBe('Secreta123');
      expect(result).toMatchObject({ email: 'nuevo@example.com', role: Role.ADMIN });
      expect(result).not.toHaveProperty('password');
    });

    it('usa el rol USER por defecto', async () => {
      usersRepository.findOneBy.mockResolvedValue(null);

      const result = await service.createByAdmin({
        email: 'nuevo@example.com',
        password: 'Secreta123',
      });

      expect(result.role).toBe(Role.USER);
    });

    it('responde 409 si el email ya existe', async () => {
      usersRepository.findOneBy.mockResolvedValue(stored);

      await expect(
        service.createByAdmin({ email: stored.email, password: 'Secreta123' }),
      ).rejects.toBeInstanceOf(ConflictException);
      expect(usersRepository.save).not.toHaveBeenCalled();
    });
  });

  describe('updateByAdmin', () => {
    it('cambia el rol de otro usuario', async () => {
      usersRepository.findOneBy.mockResolvedValue(stored);

      const result = await service.updateByAdmin('admin-1', 'user-2', { role: Role.ADMIN });

      expect(usersRepository.update).toHaveBeenCalledWith('user-2', { role: Role.ADMIN });
      expect(result.role).toBe(Role.ADMIN);
    });

    it('rechaza (400) que el admin cambie su propio rol', async () => {
      usersRepository.findOneBy.mockResolvedValue({ ...stored, id: 'admin-1', role: Role.ADMIN });

      await expect(
        service.updateByAdmin('admin-1', 'admin-1', { role: Role.USER }),
      ).rejects.toBeInstanceOf(BadRequestException);
      expect(usersRepository.update).not.toHaveBeenCalled();
    });

    it('cifra la contraseña nueva', async () => {
      usersRepository.findOneBy.mockResolvedValue(stored);

      await service.updateByAdmin('admin-1', 'user-2', { password: 'NuevaClave123' });

      const [, changes] = usersRepository.update.mock.calls[0] as [string, { password: string }];
      expect(changes.password).not.toBe('NuevaClave123');
    });

    it('responde 409 si el email nuevo ya lo usa otro usuario', async () => {
      usersRepository.findOneBy
        .mockResolvedValueOnce(stored)
        .mockResolvedValueOnce({ id: 'user-3' });

      await expect(
        service.updateByAdmin('admin-1', 'user-2', { email: 'ocupado@example.com' }),
      ).rejects.toBeInstanceOf(ConflictException);
    });

    it('responde 404 si el usuario no existe', async () => {
      usersRepository.findOneBy.mockResolvedValue(null);

      await expect(
        service.updateByAdmin('admin-1', 'nope', { role: Role.ADMIN }),
      ).rejects.toBeInstanceOf(NotFoundException);
    });
  });

  describe('removeByAdmin', () => {
    it('elimina a otro usuario', async () => {
      usersRepository.delete.mockResolvedValue({ affected: 1 });

      await expect(service.removeByAdmin('admin-1', 'user-2')).resolves.toBeUndefined();
      expect(usersRepository.delete).toHaveBeenCalledWith('user-2');
    });

    it('rechaza (400) que el admin se elimine a sí mismo', async () => {
      await expect(service.removeByAdmin('admin-1', 'admin-1')).rejects.toBeInstanceOf(
        BadRequestException,
      );
      expect(usersRepository.delete).not.toHaveBeenCalled();
    });

    it('responde 404 si el usuario no existe', async () => {
      usersRepository.delete.mockResolvedValue({ affected: 0 });

      await expect(service.removeByAdmin('admin-1', 'nope')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });
});
