import { app } from '../../server.js';
import { db } from '../../src/config/db.js';

const server = app.listen(0, '127.0.0.1', () => {
    process.send({ port: server.address().port });
});

process.on('message', async (message) => {
    if (message !== 'stop') return;
    await new Promise((resolve) => server.close(resolve));
    await db.end();
    process.disconnect();
});
