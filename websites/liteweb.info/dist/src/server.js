"use strict";

// The deploy looks for dist/src/server.js. The app keeps living in scripts/server.js
// so __dirname, html/, and .env paths stay where they are. npm start runs that file.
require("../../scripts/server.js");
