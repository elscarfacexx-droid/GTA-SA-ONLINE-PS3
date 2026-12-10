const net = require("net");

const PORT = 7777;
const MAX_PLAYERS = 64;
const MAX_LINE = 1024;

const players = new Map();
let nextId = 1;

function send(socket, message) {
  if (!socket.destroyed) {
    socket.write(message + "\n");
  }
}

function broadcast(message, exceptId = null) {
  for (const [id, player] of players) {
    if (id !== exceptId) {
      send(player.socket, message);
    }
  }
}

function removePlayer(id) {
  const player = players.get(id);
  if (!player) return;

  players.delete(id);
  broadcast(`SAIU:${id}`);

  console.log(`${player.name} desconectado`);
}

const server = net.createServer((socket) => {
  if (players.size >= MAX_PLAYERS) {
    socket.end("SERVIDOR_CHEIO\n");
    return;
  }

  const id = nextId++;

  const player = {
    id,
    name: `Jogador${id}`,
    x: 0,
    y: 0,
    z: 0,
    socket
  };

  players.set(id, player);
  socket.setEncoding("utf8");

  let buffer = "";

  send(socket, `BEM-VINDO:${id},${player.name}`);

  broadcast(`ENTROU:${id},${player.name}`, id);

  console.log(`${player.name} conectado`);

  socket.on("data", (chunk) => {
    buffer += chunk;

    if (buffer.length > MAX_LINE * 4 &&
        !buffer.includes("\n")) {
      socket.destroy();
      return;
    }

    let index;

    while ((index = buffer.indexOf("\n")) !== -1) {
      const message = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);

      if (!message) continue;

      if (message.length > MAX_LINE) {
        socket.destroy();
        return;
      }

      if (message.startsWith("NOME:")) {
        const name = message
          .slice(5)
          .replace(/[,\r\n]/g, "")
          .trim()
          .slice(0, 20);

        if (name) {
          player.name = name;
          send(socket, `NOME_ATUALIZADO:${name}`);
          broadcast(`NOME:${id},${name}`, id);
        }
      }

      else if (message.startsWith("POS:")) {
        const coords = message
          .slice(4)
          .split(",")
          .map(Number);

        if (
          coords.length === 3 &&
          coords.every(
            value => Number.isFinite(value) &&
            Math.abs(value) <= 100000
          )
        ) {
          [player.x, player.y, player.z] = coords;

          broadcast(
            `POSICAO:${id},${player.name},${player.x},${player.y},${player.z}`,
            id
          );
        }
      }

      else if (message === "LISTA") {
        for (const p of players.values()) {
          send(
            socket,
            `PLAYER:${p.id},${p.name},${p.x},${p.y},${p.z}`
          );
        }

        send(socket, "FIM_LISTA");
      }
    }
  });

  socket.on("close", () => removePlayer(id));

  socket.on("error", (error) => {
    console.log("Erro de conexão:", error.message);
    removePlayer(id);
  });
});

server.on("error", (error) => {
  console.error("Erro no servidor:", error.message);
});

server.listen(PORT, "0.0.0.0", () => {
  console.log("GTA SA ONLINE iniciado!");
  console.log("Porta:", PORT);
  console.log("Limite:", MAX_PLAYERS);
});
            
