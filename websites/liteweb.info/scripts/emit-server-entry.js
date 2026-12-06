const fs = require("fs");
const path = require("path");

const dir = path.join(__dirname, "..", "dist", "src");
const entry = `"use strict";

// The deploy looks for dist/src/server.js. The app keeps living in scripts/server.js
// so __dirname, html/, and .env paths stay where they are. npm start runs that file.
require("../../scripts/server.js");
`;

fs.mkdirSync(dir, { recursive: true });
fs.writeFileSync(path.join(dir, "server.js"), entry);
