// -----------------------------------------------------------------------------
// The fake Dune HD player as a real HTTP server, to exercise the integration
// in its locked-down container (node tools/fake-dune-server.js [port]).
// Not used by `npm test` (the tests never open a socket).
// -----------------------------------------------------------------------------

import { createServer } from 'node:http';
import { FakeDune } from '../test/helpers/fakeDune.js';

const port = Number(process.argv[2] ?? 80);
const player = new FakeDune({ host: `localhost:${port}` }).play({
  extraCaption: 'Blender Foundation',
  picture: '',
});

createServer((request, response) => {
  const url = new URL(request.url, 'http://localhost');
  if (url.pathname !== '/cgi-bin/do') {
    response.writeHead(404).end('Not found');
    return;
  }
  const body = player.handle(url.searchParams);
  console.log(`${url.search} -> ${player.playerState}`);
  response.writeHead(200, { 'content-type': 'text/xml' }).end(body);
}).listen(port, () => console.log(`Fake Dune HD on port ${port}`));
