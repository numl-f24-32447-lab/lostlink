// Build: copy the app's source into dist/. The app is plain CommonJS
// JavaScript, so the build is a copy; dependencies stay external.
const fs = require('fs');
const path = require('path');

const root = __dirname;
const dist = path.join(root, 'dist');

fs.rmSync(dist, { recursive: true, force: true });
fs.cpSync(path.join(root, 'src'), dist, { recursive: true });
console.log('Built server into dist/');
