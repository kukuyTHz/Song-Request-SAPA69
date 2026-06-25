// ลบข้อความทั้งหมดในห้อง Discord (รันโดย GitHub Actions ทุกวัน 16:00)
// ใช้ Discord bot token + channel id จาก environment variables

const TOKEN = process.env.DISCORD_BOT_TOKEN;
const CHANNEL_ID = process.env.DISCORD_CHANNEL_ID;

if (!TOKEN || !CHANNEL_ID) {
  console.error("Missing DISCORD_BOT_TOKEN or DISCORD_CHANNEL_ID");
  process.exit(1);
}

const API = "https://discord.com/api/v10";
const headers = {
  Authorization: `Bot ${TOKEN}`,
  "Content-Type": "application/json",
};

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ดึงข้อความล่าสุด (สูงสุด 100 ต่อรอบ)
async function fetchMessages() {
  const res = await fetch(`${API}/channels/${CHANNEL_ID}/messages?limit=100`, {
    headers,
  });
  if (!res.ok) {
    throw new Error(`fetch messages failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

// ลบหลายข้อความพร้อมกัน (ใช้ได้กับข้อความอายุ < 14 วัน, 2-100 อัน)
async function bulkDelete(ids) {
  const res = await fetch(`${API}/channels/${CHANNEL_ID}/messages/bulk-delete`, {
    method: "POST",
    headers,
    body: JSON.stringify({ messages: ids }),
  });
  if (!res.ok) {
    throw new Error(`bulk delete failed: ${res.status} ${await res.text()}`);
  }
}

// ลบทีละข้อความ (เผื่อกรณีเหลือ 1 อัน — bulk-delete ต้องการ >= 2)
async function deleteOne(id) {
  const res = await fetch(`${API}/channels/${CHANNEL_ID}/messages/${id}`, {
    method: "DELETE",
    headers,
  });
  if (!res.ok && res.status !== 404) {
    throw new Error(`delete failed: ${res.status} ${await res.text()}`);
  }
}

async function main() {
  let total = 0;
  while (true) {
    const messages = await fetchMessages();
    if (messages.length === 0) break;

    const ids = messages.map((m) => m.id);
    if (ids.length >= 2) {
      await bulkDelete(ids);
    } else {
      await deleteOne(ids[0]);
    }
    total += ids.length;

    // หลีกเลี่ยง rate limit
    await sleep(1500);
  }
  console.log(`Deleted ${total} message(s).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
