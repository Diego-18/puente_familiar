declare global {
  namespace Express {
    interface Request {
      /** Correlaciona logs y respuestas; lo asigna RequestIdMiddleware. */
      id?: string;
      /** Sesión vigente; la asigna AuthGuard en las rutas protegidas. */
      auth?: import('../../modules/auth/auth.service').AuthenticatedSession;
    }
  }
}

export {};
