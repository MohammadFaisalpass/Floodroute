// Explicit Vercel function for Admin user actions such as invite, resend invitation, role, enable and disable.
// Keep authorization and business logic in the shared Express application.
import { createApp } from '../../../src/app.js';

const app = createApp();

export default app;
