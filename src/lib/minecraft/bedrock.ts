import dgram from "node:dgram";
import net from "node:net";
import type { CheckResult } from "./types";
import { offlineResult } from "./types";

export const BEDROCK_PING_ID = 0x01;
export const BEDROCK_PONG_ID = 0x1c;
export const BEDROCK_MAGIC = Buffer.from([
  0x00, 0xff, 0xff, 0x00, 0xfe, 0xfe, 0xfe, 0xfe, 0xfd, 0xfd, 0xfd, 0xfd, 0x12, 0x34, 0x56, 0x78,
]);

const PONG_HEADER_LENGTH = 35;

export function encodeBedrockPing(timestampMs = Date.now(), clientGuid = 0n): Buffer {
  const buf = Buffer.alloc(33);
  buf.writeUInt8(BEDROCK_PING_ID, 0);
  buf.writeBigInt64BE(BigInt(timestampMs), 1);
  BEDROCK_MAGIC.copy(buf, 9);
  buf.writeBigInt64BE(clientGuid, 25);
  return buf;
}

export function decodeBedrockPong(buf: Buffer): {
  timestamp: bigint;
  serverGuid: bigint;
  serverIdString: string;
} {
  if (buf.length < 1) throw new Error("Empty datagram");
  if (buf[0] !== BEDROCK_PONG_ID) throw new Error(`Unexpected packet id: ${buf[0]}`);
  if (buf.length < PONG_HEADER_LENGTH) throw new Error("Truncated pong");
  const magic = buf.subarray(17, 33);
  if (!magic.equals(BEDROCK_MAGIC)) throw new Error("Invalid magic");
  const timestamp = buf.readBigInt64BE(1);
  const serverGuid = buf.readBigInt64BE(9);
  const stringLength = buf.readUInt16BE(33);
  if (buf.length < PONG_HEADER_LENGTH + stringLength) throw new Error("Truncated status string");
  const serverIdString = buf
    .subarray(PONG_HEADER_LENGTH, PONG_HEADER_LENGTH + stringLength)
    .toString("utf8");
  return { timestamp, serverGuid, serverIdString };
}

function parseCount(value: string | undefined): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) && n >= 0 ? n : 0;
}

export function parseBedrockStatus(serverIdString: string): {
  playersOnline: number;
  playersMax: number;
  version: string | null;
  motd: string;
} {
  const parts = serverIdString.split(";");
  if (parts.length < 6) throw new Error("Invalid Bedrock status string");
  const version = (parts[3] ?? "").trim() || null;
  const motd = [parts[1] ?? "", parts[7] ?? ""]
    .map((line) => line.trim())
    .filter((line) => line.length > 0)
    .join("\n");
  return {
    playersOnline: parseCount(parts[4]),
    playersMax: parseCount(parts[5]),
    version,
    motd,
  };
}

export function bedrockSocketType(host: string): "udp4" | "udp6" {
  return net.isIP(host) === 6 ? "udp6" : "udp4";
}

export function pingBedrock(host: string, port = 19132, timeoutMs = 5000): Promise<CheckResult> {
  return new Promise((resolve) => {
    const startedAt = Date.now();
    const socket = dgram.createSocket(bedrockSocketType(host));
    let settled = false;
    let remote: { address?: string; port?: number } | undefined;

    const finish = (result: CheckResult) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      try {
        socket.close();
      } catch {
        // already closed
      }
      resolve(result);
    };

    const timer = setTimeout(() => finish(offlineResult(null)), timeoutMs);

    socket.on("error", () => finish(offlineResult(null)));

    socket.on("message", (msg, rinfo) => {
      if (!remote || rinfo.port !== remote.port || rinfo.address !== remote.address) return;
      try {
        const pong = decodeBedrockPong(msg);
        const status = parseBedrockStatus(pong.serverIdString);
        finish({
          online: true,
          playersOnline: status.playersOnline,
          playersMax: status.playersMax,
          latencyMs: Date.now() - startedAt,
          version: status.version,
          motd: status.motd,
        });
      } catch {
        finish(offlineResult(null));
      }
    });

    socket.connect(port, host, () => {
      try {
        remote = socket.remoteAddress();
      } catch {
        finish(offlineResult(null));
        return;
      }
      socket.send(encodeBedrockPing(Date.now()), (error) => {
        if (error) finish(offlineResult(null));
      });
    });
  });
}
