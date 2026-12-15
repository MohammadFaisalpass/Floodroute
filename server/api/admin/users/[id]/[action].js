// Explicit Vercel entrypoint for Admin user mutations: enable, ban, role and resend-invite.
// The shared Express app retains CORS, authentication, authorization and business logic.
import { createApp } from '../../../../src/app.js';

const app = createApp();

export default app;
