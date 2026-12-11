import "dotenv/config";
import { app } from "./app.js";
import { parseEnv } from "./config/env.js";

const config = parseEnv();

app.listen(config.port);
