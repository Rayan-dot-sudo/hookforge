export class SseHub {
  constructor() {
    this.clients = new Set();
  }

  subscribe(req, res) {
    res.writeHead(200, {
      'content-type': 'text/event-stream; charset=utf-8',
      'cache-control': 'no-cache, no-transform',
      connection: 'keep-alive',
      'x-accel-buffering': 'no',
    });
    res.write(': connected\n\n');

    this.clients.add(res);
    const cleanup = () => {
      this.clients.delete(res);
    };
    req.on('close', cleanup);
    req.on('error', cleanup);
  }

  broadcast(eventName, data) {
    const payload = `event: ${eventName}\ndata: ${JSON.stringify(data)}\n\n`;
    for (const client of this.clients) {
      try {
        client.write(payload);
      } catch {
        this.clients.delete(client);
      }
    }
  }

  closeAll() {
    for (const client of this.clients) {
      try {
        client.end();
      } catch {
        // ignore closed sockets
      }
    }
    this.clients.clear();
  }

  get size() {
    return this.clients.size;
  }
}
