declare global {
  namespace Express {
    interface Request {
      /** Correlaciona logs y respuestas; lo asigna RequestIdMiddleware. */
      id?: string;
    }
  }
}

export {};
