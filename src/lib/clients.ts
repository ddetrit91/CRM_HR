import { db, serialized } from './db';

export type CrmClient = {
  id: number;
  name: string;
  phone: string;
  address: string;
  lat: number;
  lon: number;
  requestCount: number;
};

export type ClientInput = { name: string; phone: string; address: string; lat: number; lon: number };

type Row = Record<string, unknown>;

const SELECT = `SELECT c.id, c.name, c.phone, c.address, c.lat, c.lon,
  (SELECT COUNT(*) FROM requests r WHERE r.client_id = c.id) AS request_count FROM clients c`;

function toClient(r: Row): CrmClient {
  return {
    id: Number(r.id),
    name: String(r.name),
    phone: String(r.phone),
    address: String(r.address),
    lat: Number(r.lat),
    lon: Number(r.lon),
    requestCount: Number(r.request_count),
  };
}

export async function listClients(): Promise<CrmClient[]> {
  const res = await (await db()).execute(`${SELECT} ORDER BY c.name`);
  return res.rows.map((r) => toClient(r as unknown as Row));
}

export async function getClientById(id: number): Promise<CrmClient | null> {
  const res = await (await db()).execute({ sql: `${SELECT} WHERE c.id = ?`, args: [id] });
  return res.rows[0] ? toClient(res.rows[0] as unknown as Row) : null;
}

export function insertClient(input: ClientInput): Promise<number> {
  return serialized(async () => {
    const res = await (await db()).execute({
      sql: 'INSERT INTO clients (name, phone, address, lat, lon) VALUES (?, ?, ?, ?, ?) RETURNING id',
      args: [input.name, input.phone, input.address, input.lat, input.lon],
    });
    return Number(res.rows[0].id);
  });
}

// The visit address of the client's requests follows the client.
export function updateClientRow(id: number, input: ClientInput): Promise<void> {
  return serialized(async () => {
    await (await db()).batch(
      [
        {
          sql: 'UPDATE clients SET name = ?, phone = ?, address = ?, lat = ?, lon = ? WHERE id = ?',
          args: [input.name, input.phone, input.address, input.lat, input.lon, id],
        },
        {
          sql: 'UPDATE requests SET address = ?, lat = ?, lon = ? WHERE client_id = ?',
          args: [input.address, input.lat, input.lon, id],
        },
      ],
      'write',
    );
  });
}
