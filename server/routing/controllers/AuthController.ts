import { Request, Response } from 'express';
import { Inject, Service } from 'typedi';
import { Controller, Get, Post, Req, Res } from '@tosarus/routing-express';
import {
  AuthConfig,
  clearLogin,
  clearSession,
  createLoginAttempt,
  fetchGoogleUser,
  getLoginUrl,
  readLogin,
  writeLogin,
  writeSession,
} from '../../auth';
import { UsersService } from '../../services';
import { AUTH_CONFIG } from '../injectTokens';

// The browser opens login and callback as pages, so they always end in a redirect
@Controller('/auth')
@Service()
export class AuthController {
  constructor(
    @Inject(AUTH_CONFIG) private config_: AuthConfig,
    private users_: UsersService
  ) {}

  @Get('/login')
  login(@Res() res: Response) {
    const login = createLoginAttempt();
    writeLogin(this.config_, res, login);
    res.redirect(getLoginUrl(this.config_, login));
    return res;
  }

  @Get('/callback')
  async callback(@Req() req: Request, @Res() res: Response) {
    const { code, error, state } = req.query;
    const login = readLogin(this.config_, req);
    clearLogin(this.config_, res);
    try {
      if (!login || state !== login.state) {
        throw new Error('The login was not started in this browser, or took too long');
      }
      if (error === 'access_denied') {
        // cancelled on Google's page
        res.redirect('/');
        return res;
      }
      if (typeof code !== 'string') {
        throw new Error(`Google sent no code: ${error}`);
      }
      const signedIn = await fetchGoogleUser(this.config_, login, code);
      const user = await this.users_.signIn(signedIn);
      if (!user) {
        res.redirect('/?login=denied');
        return res;
      }
      // the saved email is the key of the user's data, Google may write it differently
      writeSession(this.config_, res, { ...signedIn, email: user.email });
      res.redirect('/');
    } catch (err) {
      console.error('Sign-in failed:', err);
      res.redirect('/?login=failed');
    }
    return res;
  }

  @Post('/logout')
  logout(@Res() res: Response) {
    clearSession(this.config_, res);
    return null;
  }
}
