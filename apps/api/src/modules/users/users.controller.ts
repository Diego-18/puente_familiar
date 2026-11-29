import { ConfigService } from '@nestjs/config';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Res,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiNoContentResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Response } from 'express';
import { Roles } from '../../common/auth/decorators';
import {
  CreateUserDto,
  QueryUsersDto,
  ReplaceUserDto,
  UpdateUserDto,
  UserListResponseDto,
  UserResponseDto,
} from './dto';
import { UsersService } from './users.service';

@ApiTags('Users')
@ApiBearerAuth()
@Roles('admin')
@Controller('users')
export class UsersController {
  constructor(
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {}

  @Post()
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Crear un usuario' })
  @ApiCreatedResponse({ type: UserResponseDto, description: 'Usuario creado' })
  @ApiConflictResponse({ description: 'Email duplicado' })
  async create(
    @Body() dto: CreateUserDto,
    @Res({ passthrough: true }) response: Response,
  ): Promise<UserResponseDto> {
    const user = await this.usersService.create(dto);
    const prefix = this.config.get<string>('API_PREFIX') ?? 'api/v1';
    response.setHeader('Location', `/${prefix}/users/${user.id}`);
    return UserResponseDto.from(user);
  }

  @Get()
  @ApiOperation({ summary: 'Listar usuarios (paginado y filtrable)' })
  @ApiOkResponse({ type: UserListResponseDto })
  async findAll(@Query() query: QueryUsersDto): Promise<UserListResponseDto> {
    const { items, meta } = await this.usersService.findAll(query);
    return {
      data: items.map((user) => UserResponseDto.from(user)),
      meta,
    };
  }

  @Get(':id')
  @ApiOperation({ summary: 'Obtener un usuario por ID' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado' })
  async findOne(@Param('id', ParseUUIDPipe) id: string): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.usersService.findOne(id));
  }

  @Put(':id')
  @ApiOperation({ summary: 'Reemplazar completamente un usuario' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado' })
  @ApiConflictResponse({ description: 'Email duplicado' })
  async replace(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ReplaceUserDto,
  ): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.usersService.replace(id, dto));
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Actualizar parcialmente un usuario' })
  @ApiOkResponse({ type: UserResponseDto })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado' })
  @ApiConflictResponse({ description: 'Email duplicado' })
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateUserDto,
  ): Promise<UserResponseDto> {
    return UserResponseDto.from(await this.usersService.update(id, dto));
  }

  @Delete(':id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Eliminar un usuario' })
  @ApiNoContentResponse({ description: 'Usuario eliminado' })
  @ApiNotFoundResponse({ description: 'Usuario no encontrado' })
  @ApiConflictResponse({ description: 'La cuenta tiene registros en fondos' })
  async remove(@Param('id', ParseUUIDPipe) id: string): Promise<void> {
    await this.usersService.remove(id);
  }
}
