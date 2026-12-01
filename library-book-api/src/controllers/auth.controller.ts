import type { Request, Response } from 'express';
import * as authService from '../services/auth.service.js';
import { credentialsSchema, refreshTokenBodySchema } from '../schemas/auth.schema.js';
import { HttpError } from '../errors/http-error.js';

export async function register(req: Request, res: Response): Promise<void> {
  const input = credentialsSchema.parse(req.body);
  res.status(201).json({ user: await authService.register(input) });
}

export async function login(req: Request, res: Response): Promise<void> {
  const input = credentialsSchema.parse(req.body);
  res.json(await authService.login(input));
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const { refreshToken } = refreshTokenBodySchema.parse(req.body);
  res.json(await authService.refresh(refreshToken));
}

export async function logout(req: Request, res: Response): Promise<void> {
  const { refreshToken } = refreshTokenBodySchema.parse(req.body);
  await authService.logout(refreshToken);
  res.status(204).send();
}

export async function me(req: Request, res: Response): Promise<void> {
  if (!req.user) throw new HttpError(401, 'Authentication required');
  res.json({ user: await authService.getCurrentUser(req.user.id) });
}
