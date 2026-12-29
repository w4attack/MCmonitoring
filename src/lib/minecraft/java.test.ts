import net from "node:net";
import { afterEach, describe, expect, it } from "vitest";
import {
  buildHandshakePacket,
  buildStatusRequestPacket,
  decodeStatusResponse,
  decodeVarInt,
  encodeString,
  encodeVarInt,
  MAX_STATUS_PACKET_BYTES,
  parseJavaMotd,
  parseJavaStatus,
  pingJava,
} from "@/lib/minecraft/java";

const servers: net.Server[] = [];
const sockets: net.Socket[] = [];

afterEach(async () => {
  for (const socket of sockets.splice(0)) socket.destroy();
  await Promise.all(
    servers.splice(0).map(
      (server) =>
        new Promise<void>((resolve) => {
          server.close(() => resolve());
        }),
    ),
  );
});

function buildStatusFrame(json: string): Buffer {
  const payload = Buffer.concat([encodeVarInt(0), encodeString(json)]);
  return Buffer.concat([encodeVarInt(payload.length), payload]);
}

function listen(handler: (socket: net.Socket) => void): Promise<{ port: number }> {
  return new Promise((resolve, reject) => {
    const server = net.createServer((socket) => {
      sockets.push(socket);
      handler(socket);
    });
    servers.push(server);
    server.on("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const address = server.address();
      if (address && typeof address === "object") resolve({ port: address.port });
      else reject(new Error("no address"));
    });
  });
}

describe("varint", () => {
  it("roundtrips values up to int32 max", () => {
    for (const value of [0, 1, 127, 128, 255, 300, 25565, 2097151, 2147483647]) {
      const encoded = encodeVarInt(value);
      const decoded = decodeVarInt(encoded);
      expect(decoded.value).toBe(value);
      expect(decoded.bytesRead).toBe(encoded.length);
    }
  });

  it("encodes 300 as ac 02", () => {
    expect([...encodeVarInt(300)]).toEqual([0xac, 0x02]);
  });

  it("throws on truncated varint", () => {
    expect(() => decodeVarInt(Buffer.from([0x80]))).toThrow();
  });

  it("throws on a too-long varint", () => {
    expect(() => decodeVarInt(Buffer.from([0x80, 0x80, 0x80, 0x80, 0x80, 0x01]))).toThrow();
  });
});

describe("packet building", () => {
  it("builds handshake with expected fields", () => {
    const packet = buildHandshakePacket("mc.example.com", 25565, 767);
    let offset = 0;
    const length = decodeVarInt(packet, offset);
    offset += length.bytesRead;
    expect(length.value).toBe(packet.length - offset);

    const packetId = decodeVarInt(packet, offset);
    offset += packetId.bytesRead;
    expect(packetId.value).toBe(0);

    const protocol = decodeVarInt(packet, offset);
    offset += protocol.bytesRead;
    expect(protocol.value).toBe(767);

    const hostLen = decodeVarInt(packet, offset);
    offset += hostLen.bytesRead;
    const host = packet.subarray(offset, offset + hostLen.value).toString("utf8");
    offset += hostLen.value;
    expect(host).toBe("mc.example.com");

    expect(packet.readUInt16BE(offset)).toBe(25565);
    offset += 2;

    const nextState = decodeVarInt(packet, offset);
    expect(nextState.value).toBe(1);
  });

  it("builds status request as 01 00", () => {
    expect([...buildStatusRequestPacket()]).toEqual([0x01, 0x00]);
  });
});

describe("status response decoding", () => {
  const json = JSON.stringify({
    version: { name: "Paper 1.21", protocol: 767 },
    players: { max: 20, online: 5 },
    description: { text: "Привет ", extra: [{ text: "мир" }] },
  });

  it("decodes a status frame", () => {
    const frame = buildStatusFrame(json);
    expect(decodeStatusResponse(frame).rawJson).toBe(json);
  });

  it("throws on wrong packet id", () => {
    const payload = Buffer.concat([encodeVarInt(0x01), encodeString(json)]);
    const frame = Buffer.concat([encodeVarInt(payload.length), payload]);
    expect(() => decodeStatusResponse(frame)).toThrow();
  });

  it("throws on truncated frame", () => {
    const frame = buildStatusFrame(json);
    expect(() => decodeStatusResponse(frame.subarray(0, frame.length - 5))).toThrow();
  });

  it("rejects a status packet larger than the configured cap", () => {
    const payload = Buffer.alloc(MAX_STATUS_PACKET_BYTES + 1);
    const frame = Buffer.concat([encodeVarInt(payload.length), payload]);
    expect(() => decodeStatusResponse(frame)).toThrow();
  });

  it("parses players, version and motd", () => {
    const status = parseJavaStatus(json);
    expect(status.playersOnline).toBe(5);
    expect(status.playersMax).toBe(20);
    expect(status.version).toBe("Paper 1.21");
    expect(status.motd).toBe("Привет мир");
  });
});

describe("parseJavaMotd", () => {
  it("handles string and nested extra object", () => {
    expect(parseJavaMotd("Просто текст")).toBe("Просто текст");
    expect(
      parseJavaMotd({
        text: "A",
        extra: [{ text: "B" }, { text: "C", extra: [{ text: "D" }] }],
      }),
    ).toBe("ABCD");
    expect(parseJavaMotd(undefined)).toBe("");
  });
});

describe("pingJava network", () => {
  it("returns online status from a loopback Java server", async () => {
    const { port } = await listen((socket) => {
      socket.once("data", () => {
        socket.write(buildStatusFrame(json));
      });
    });
    const result = await pingJava("127.0.0.1", port, 2000);
    expect(result.online).toBe(true);
    expect(result.playersOnline).toBe(5);
    expect(result.playersMax).toBe(20);
    expect(result.version).toBe("Paper 1.21");
    expect(result.motd).toBe("Привет мир");
    expect(typeof result.latencyMs).toBe("number");
  });

  it("returns offline on timeout", async () => {
    const { port } = await listen(() => {
      // accept and never respond
    });
    const result = await pingJava("127.0.0.1", port, 200);
    expect(result.online).toBe(false);
    expect(result.playersOnline).toBeNull();
  });

  it("returns offline when a server drips bytes to keep the connection alive", async () => {
    const slowJson = JSON.stringify({ description: "slow-drip-response" });
    const frame = buildStatusFrame(slowJson);
    const { port } = await listen((socket) => {
      socket.once("data", () => {
        let offset = 0;
        const timer = setInterval(() => {
          if (socket.destroyed || offset >= frame.length) {
            clearInterval(timer);
            return;
          }
          socket.write(frame.subarray(offset, offset + 1));
          offset += 1;
        }, 25);
        socket.on("close", () => clearInterval(timer));
      });
    });
    const startedAt = Date.now();
    const result = await pingJava("127.0.0.1", port, 120);
    expect(result.online).toBe(false);
    expect(Date.now() - startedAt).toBeLessThan(500);
  });

  it("returns offline for an oversized status response", async () => {
    const bigJson = JSON.stringify({
      players: { online: 1, max: 2 },
      description: "x".repeat(MAX_STATUS_PACKET_BYTES + 1024),
    });
    const { port } = await listen((socket) => {
      socket.once("data", () => {
        socket.write(buildStatusFrame(bigJson));
      });
    });
    const result = await pingJava("127.0.0.1", port, 1500);
    expect(result.online).toBe(false);
  });

  it("returns offline when connection is refused", async () => {
    const { port } = await listen(() => {});
    const server = servers.pop();
    await new Promise<void>((resolve) => server?.close(() => resolve()));
    const result = await pingJava("127.0.0.1", port, 500);
    expect(result.online).toBe(false);
  });

  it("returns offline on malformed response", async () => {
    const { port } = await listen((socket) => {
      socket.once("data", () => {
        socket.write(Buffer.from([0x05, 0x01, 0x00, 0x00, 0x00, 0x00]));
      });
    });
    const result = await pingJava("127.0.0.1", port, 500);
    expect(result.online).toBe(false);
  });
});

const json = JSON.stringify({
  version: { name: "Paper 1.21", protocol: 767 },
  players: { max: 20, online: 5 },
  description: { text: "Привет ", extra: [{ text: "мир" }] },
});
