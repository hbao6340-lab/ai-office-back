import {
  Controller,
  Post,
  Body,
  UseGuards,
  Request,
  Get,
  UseInterceptors,
} from "@nestjs/common";
import { AuthService } from "./auth.service";
import { LocalAuthGuard } from "./guards/local-auth.guard";
import { JwtAuthGuard } from "./guards/jwt-auth.guard";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Public } from "../common/decorators/public.decorator";
import { AuthGuard } from "../common/guards/auth.guard";

@Controller("auth")
export class AuthController {
  constructor(private authService: AuthService) {}

  @Public()
  @UseGuards(LocalAuthGuard)
  @Post("login")
  async login(@Request() req: any) {
    return this.authService.login(req.user);
  }

  @Public()
  @Post("register")
  async register(@Body() body: { email: string; username: string; password: string; fullName: string }) {
    return this.authService.register(body);
  }

  @Public()
  @Get("setup/status")
  async setupStatus() {
    return { initialized: await this.authService.isInitialized() };
  }

  @Public()
  @Post("setup/ceo")
  async setupCEO(@Body() body: { email: string; username: string; password: string; fullName: string; setupToken: string }) {
    return this.authService.setupCEO(body);
  }

  @Public()
  @Post("refresh")
  async refresh(@Body() body: { refreshToken: string }) {
    return this.authService.refresh(body.refreshToken);
  }

  @UseGuards(JwtAuthGuard)
  @Post("logout")
  async logout(@CurrentUser() user: any) {
    return this.authService.logout(user.sub);
  }

  @UseGuards(JwtAuthGuard)
  @Get("me")
  async me(@CurrentUser() user: any) {
    return this.authService.me(user.sub);
  }
}
