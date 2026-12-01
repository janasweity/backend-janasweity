import 'dotenv/config'; // must load before env.js and app.js
import { env } from './config/env.js'; // validates env vars; throws before anything starts
import { app } from './app.js';

app.listen(env.PORT, () => {
  console.log(`Library Book API running on http://localhost:${env.PORT}`);
});
