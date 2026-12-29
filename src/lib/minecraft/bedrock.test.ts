import dgram from "node:dgram";
import { afterEach, describe, expect, it } from "vitest";
import {
  BEDROCK_MAGIC,
  BEDROCK_PONG_ID,
  bedrockSocketType,
  decodeBedrockPong,
  encodeBedrockPing,
  parseBedrockStatus,
  pingBedrock,
} from "@/lib/minecraft/bedrock";

const sockets: dgram.Socket[] = [];

afterEach(() => {
  for (const socket of sockets.splice(0)) {
    try {
      socket.close();
    } catch {
      // already closed
    }
  }
});

const SERVER_STRING = "MCPE;Test Server;671;1.21.0;7;50;123456789;Second line;Survival;1;19132;19133";

function buildPong(status = SERVER_STRING): Buffer {
  const data = Buffer.from(status, "utf8");
  const buf = Buffer.alloc(35 + data.length);
  buf.writeUInt8(BEDROCK_PONG_ID, 0);
  buf.writeBigInt64BE(1234n, 1);
  buf.writeBigInt64BE(987654321n, 9);
  BEDROCK_MAGIC.copy(buf, 17);
  buf.writeUInt16BE(data.length, 33);
  data.copy(buf, 35);
  return buf;
}

function startUdpServer(handler: (msg: Buffer, rinfo: dgram.RemoteInfo, socket: dgram.Socket) => void) {
  return new Promise<{ port: number; socket: dgram.Socket }>((resolve, reject) => {
    const socket = dgram.createSocket("udp4");
    sockets.push(socket);
    socket.on("error", reject);
    socket.on("message", (msg, rinfo) => handler(msg, rinfo, socket));
    socket.bind(0, "127.0.0.1", () => {
      resolve({ port: socket.address().port, socket });
    });
  });
}

describe("bedrockSocketType", () => {
  it("uses udp6 for IPv6 literals and udp4 otherwise", () => {
    expect(bedrockSocketType("2001:db8::1")).toBe("udp6");
    expect(bedrockSocketType("::1")).toBe("udp6");
    expect(bedrockSocketType("127.0.0.1")).toBe("udp4");
    expect(bedrockSocketType("mc.example.com")).toBe("udp4");
  });
});

describe("encodeBedrockPing", () => {
  it("encodes id, timestamp, magic and guid", () => {
    const buf = encodeBedrockPing(1700000000123, 42n);
    expect(buf.length).toBe(33);
    expect(buf[0]).toBe(0x01);
    expect(buf.readBigInt64BE(1)).toBe(1700000000123n);
    expect(buf.subarray(9, 25).equals(BEDROCK_MAGIC)).toBe(true);
    expect(buf.readBigInt64BE(25)).toBe(42n);
  });

  it("uses zero guid by default", () => {
    const buf = encodeBedrockPing(1000);
    expect(buf.readBigInt64BE(25)).toBe(0n);
  });
});

describe("decodeBedrockPong", () => {
  it("decodes a valid pong", () => {
    const result = decodeBedrockPong(buildPong());
    expect(result.timestamp).toBe(1234n);
    expect(result.serverGuid).toBe(987654321n);
    expect(result.serverIdString).toBe(SERVER_STRING);
  });

  it("throws on wrong packet id", () => {
    const buf = buildPong();
    buf.writeUInt8(0x00, 0);
    expect(() => decodeBedrockPong(buf)).toThrow();
  });

  it("throws on wrong magic", () => {
    const buf = buildPong();
    buf[20] ^= 0xff;
    expect(() => decodeBedrockPong(buf)).toThrow();
  });

  it("throws on truncated datagram", () => {
    expect(() => decodeBedrockPong(buildPong().subarray(0, 20))).toThrow();
    expect(() => decodeBedrockPong(buildPong().subarray(0, 40))).toThrow();
  });
});

describe("parseBedrockStatus", () => {
  it("parses players, version and two-line motd", () => {
    const status = parseBedrockStatus(SERVER_STRING);
    expect(status.playersOnline).toBe(7);
    expect(status.playersMax).toBe(50);
    expect(status.version).toBe("1.21.0");
    expect(status.motd).toBe("Test Server\nSecond line");
  });

  it("uses only first line when second is empty", () => {
    const status = parseBedrockStatus("MCPE;Only line;671;1.21.0;0;10;1;;Survival;1;19132;19133");
    expect(status.motd).toBe("Only line");
    expect(status.playersOnline).toBe(0);
  });

  it("throws on too few fields", () => {
    expect(() => parseBedrockStatus("MCPE;Broken")).toThrow();
  });
});

describe("pingBedrock network", () => {
  it("returns online status from a loopback UDP server", async () => {
    const { port } = await startUdpServer((_msg, rinfo, socket) => {
      socket.send(buildPong(), rinfo.port, rinfo.address);
    });
    const result = await pingBedrock("127.0.0.1", port, 2000);
    expect(result.online).toBe(true);
    expect(result.playersOnline).toBe(7);
    expect(result.playersMax).toBe(50);
    expect(result.version).toBe("1.21.0");
    expect(result.motd).toBe("Test Server\nSecond line");
    expect(typeof result.latencyMs).toBe("number");
  });

  it("returns offline on timeout", async () => {
    const { port } = await startUdpServer(() => {
      // never reply
    });
    const result = await pingBedrock("127.0.0.1", port, 200);
    expect(result.online).toBe(false);
    expect(result.playersOnline).toBeNull();
  });

  it("ignores a valid pong sent from a different source", async () => {
    const { port } = await startUdpServer((_msg, rinfo) => {
      const spoof = dgram.createSocket("udp4");
      sockets.push(spoof);
      spoof.bind(0, "127.0.0.1", () => {
        spoof.send(buildPong(), rinfo.port, rinfo.address);
      });
    });
    const result = await pingBedrock("127.0.0.1", port, 250);
    expect(result.online).toBe(false);
  });

  it("returns offline on malformed reply", async () => {
    const { port } = await startUdpServer((_msg, rinfo, socket) => {
      const bad = Buffer.from([0x1c, 0x00, 0x01]);
      socket.send(bad, rinfo.port, rinfo.address);
    });
    const result = await pingBedrock("127.0.0.1", port, 500);
    expect(result.online).toBe(false);
  });
});
