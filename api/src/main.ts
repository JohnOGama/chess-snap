import { createApp } from './server.js';

const app = await createApp();
const port = Number(process.env.PORT ?? 3001);
await app.listen(port);
console.log(`API ready on http://localhost:${port}/api`);
