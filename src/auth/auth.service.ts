import { UserService } from 'src/user/user.service';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { ChangePasswordDto } from './dto/change-password.dto';
import {
  Injectable,
  BadRequestException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcrypt';
import { Roles } from 'src/roles/roles.decorador';

@Injectable()
export class AuthService {
  constructor(
    private readonly userService: UserService,
    private jwtService: JwtService,
  ) {}

  async register({ name, password, email, rol }: RegisterDto) {
    const user = await this.userService.findOneByEmail(email);
    if (user) {
      throw new BadRequestException('El usuario ya existe');
    }

    if (!password) {
      throw new BadRequestException('La contraseña es requerida');
    }

    if (!rol) {
      throw new BadRequestException('El rol es requerido');
    }

    const creado = await this.userService.create({
      name,
      email,
      password: await bcrypt.hash(password, 10),
      rol,
    });
    const { password: _hash, ...publico } = creado;
    return publico;
  }

  /** Datos del usuario sin la contraseña */
  async findPublicUser(id: number | undefined) {
    const user = id ? await this.userService.findOneById(id) : null;
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    const { password: _hash, ...publico } = user;
    return publico;
  }
  async login({ name, password }: LoginDto) {
    // Busca al usuario por username en lugar de email
    const user = await this.userService.findByUsernameWithPassword(name);

    if (!user) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    const isPasswordValid = await bcrypt.compare(password, user.password);
    if (!isPasswordValid) {
      throw new UnauthorizedException('Usuario o contraseña incorrectos');
    }

    // Incluye el rol en el payload del JWT
    const payload = { sub: user.id, username: user.name, rol: user.rol }; // Cambiado a username
    const access_token = await this.jwtService.signAsync(payload);

    return {
      access_token, // Token con el rol incluido
      username: user.name, // Nombre de usuario en lugar de email
      rol: user.rol, // Incluye explícitamente el rol en la respuesta
    };
  }

  async changePassword(
    userId: number | undefined,
    { currentPassword, newPassword }: ChangePasswordDto,
  ) {
    if (!userId) {
      throw new UnauthorizedException('Sesión inválida, volvé a iniciar sesión');
    }
    // No hay ValidationPipe global, por eso se valida acá
    if (typeof currentPassword !== 'string' || typeof newPassword !== 'string') {
      throw new BadRequestException('Datos inválidos');
    }
    const nueva = newPassword.trim();
    if (nueva.length < 6) {
      throw new BadRequestException(
        'La nueva contraseña debe tener al menos 6 caracteres',
      );
    }
    const user = await this.userService.findByIdWithPassword(userId);
    if (!user) {
      throw new UnauthorizedException('Usuario no encontrado');
    }
    if (!(await bcrypt.compare(currentPassword, user.password))) {
      throw new BadRequestException('La contraseña actual es incorrecta');
    }
    if (currentPassword === nueva) {
      throw new BadRequestException(
        'La nueva contraseña debe ser distinta de la actual',
      );
    }
    await this.userService.updatePassword(userId, await bcrypt.hash(nueva, 10));
    return { message: 'Contraseña actualizada correctamente' };
  }

  async getUserByToken(token: string) {
    try {
      const decodedToken = this.jwtService.verify(token);
      const { email } = decodedToken;
      return this.findUserByEmail(email);
    } catch (error) {
      throw new UnauthorizedException('Token inválido');
    }
  }

  async findUserByEmail(email: string) {
    return this.userService.findOneByEmail(email);
  }
}
