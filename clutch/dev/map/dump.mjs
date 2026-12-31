import fs from 'node:fs'; import { createLayout } from '../../js/layout.js'; fs.writeFileSync(process.argv[2] || '/opt/jungle/work/map/layout.json', JSON.stringify(createLayout()));
