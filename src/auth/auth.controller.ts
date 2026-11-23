import { Controller, Post, Patch, Body, Get, Request, UseGuards } from "@nestjs/common";
import { ChangePasswordDto } from "./dto/change-password.dto";
import { AuthService } from "./auth.service";
import { LoginDto } from "./dto/login.dto";
import { RegisterDto } from "./dto/register.dto";
import { AuthGuard } from "./auth.guard";

@Controller('auth')
export class AuthController{
    constructor ( private readonly authService: AuthService){}

    @Post('register')
    register(@Body() registerDto: RegisterDto){
        return this.authService.register(registerDto);
    }

    @Post('login')
    login(@Body() loginDto: LoginDto){
        return this.authService.login(loginDto)
    }

    @UseGuards(AuthGuard)
    @Patch('change-password')
    changePassword(@Request() req, @Body() dto: ChangePasswordDto) {
        return this.authService.changePassword(req.user.sub, dto);
    }

    @UseGuards(AuthGuard)
    @Get('user')
    async getUser(@Request() req) {
        // req.user contendrá la información del usuario autenticado
        const { email } = req.user;
        const user = await this.authService.findUserByEmail(email);
        return { user };
    }
}

