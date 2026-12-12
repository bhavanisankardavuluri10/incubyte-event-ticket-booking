import dotenv from "dotenv";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { parseEnv } from "../config/env.js";
import { connectMongo, disconnectMongo } from "../db/mongoose.js";
import { hashPassword } from "../modules/auth/password.js";
import { UserModel } from "../modules/auth/user.model.js";
import { EventModel } from "../modules/events/event.model.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
dotenv.config({ path: path.resolve(__dirname, "../../.env") });

const SAMPLE_EVENTS = [
  {
    code: "CC-TECH-2027",
    name: "Cloud Native & Systems Summit",
    description:
      "Full-day engineering conference covering distributed systems, Kubernetes, and observability.",
    category: "Technology",
    venue: "NIMHANS Convention Centre",
    city: "Bengaluru",
    startsAt: new Date("2027-02-14T09:30:00.000Z"),
    endsAt: new Date("2027-02-14T18:00:00.000Z"),
    priceMinor: 149900,
    totalSeats: 300,
    seatsAvailable: 300,
    status: "published" as const,
  },
  {
    code: "CC-AI-2027",
    name: "Applied AI Builders Forum",
    description:
      "Hands-on talks on LLM evaluation, agentic workflows, and production inference.",
    category: "AI",
    venue: "T-Hub Phase 2",
    city: "Hyderabad",
    startsAt: new Date("2027-03-06T10:00:00.000Z"),
    endsAt: new Date("2027-03-06T17:30:00.000Z"),
    priceMinor: 199900,
    totalSeats: 250,
    seatsAvailable: 250,
    status: "published" as const,
  },
  {
    code: "CC-MUSIC-2027",
    name: "Midnight Acoustics Live",
    description:
      "An intimate evening of indie, folk, and electronic fusion under the open sky.",
    category: "Music",
    venue: "Royal Opera House",
    city: "Mumbai",
    startsAt: new Date("2027-03-20T19:00:00.000Z"),
    endsAt: new Date("2027-03-20T22:30:00.000Z"),
    priceMinor: 99900,
    totalSeats: 400,
    seatsAvailable: 400,
    status: "published" as const,
  },
  {
    code: "CC-SPORTS-2027",
    name: "Deccan Half Marathon & Expo",
    description:
      "Timed 21K and 10K city run with hydration stations, pacers, and finisher medals.",
    category: "Sports",
    venue: "Gachibowli Stadium",
    city: "Hyderabad",
    startsAt: new Date("2027-04-04T05:30:00.000Z"),
    endsAt: new Date("2027-04-04T10:30:00.000Z"),
    priceMinor: 79900,
    totalSeats: 500,
    seatsAvailable: 500,
    status: "published" as const,
  },
  {
    code: "CC-CULTURE-2027",
    name: "Monsoon Theatre Collective",
    description:
      "Contemporary stage drama exploring urban stories and classic Indian literature.",
    category: "Culture",
    venue: "Ranga Shankara",
    city: "Bengaluru",
    startsAt: new Date("2027-04-18T18:30:00.000Z"),
    endsAt: new Date("2027-04-18T21:00:00.000Z"),
    priceMinor: 49900,
    totalSeats: 180,
    seatsAvailable: 180,
    status: "published" as const,
  },
  {
    code: "CC-STARTUP-2027",
    name: "Founders & Seed Demo Day",
    description:
      "Early-stage founders pitch live to operators, angel investors, and product leaders.",
    category: "Startups",
    venue: "91springboard Koramangala",
    city: "Bengaluru",
    startsAt: new Date("2027-05-02T14:00:00.000Z"),
    endsAt: new Date("2027-05-02T19:00:00.000Z"),
    priceMinor: 0,
    totalSeats: 120,
    seatsAvailable: 120,
    status: "published" as const,
  },
  {
    code: "CC-NET-2027",
    name: "Design & Product Leadership Mixer",
    description:
      "Curated evening networking for product managers, designers, and staff engineers.",
    category: "Networking",
    venue: "The Quorum Club",
    city: "Gurugram",
    startsAt: new Date("2027-05-15T18:00:00.000Z"),
    endsAt: new Date("2027-05-15T21:30:00.000Z"),
    priceMinor: 59900,
    totalSeats: 100,
    seatsAvailable: 100,
    status: "published" as const,
  },
  {
    code: "CC-COMEDY-2027",
    name: "Late Night Stand-Up Showcase",
    description:
      "Six touring comedians bring fresh material for a 90-minute live comedy special.",
    category: "Culture",
    venue: "Habitat Comedy Club",
    city: "Mumbai",
    startsAt: new Date("2027-06-05T20:00:00.000Z"),
    endsAt: new Date("2027-06-05T22:00:00.000Z"),
    priceMinor: 69900,
    totalSeats: 150,
    seatsAvailable: 150,
    status: "published" as const,
  },
];

async function runSeed() {
  const config = parseEnv(process.env);
  if (config.nodeEnv === "production") {
    throw new Error("Refusing to run development seed in production.");
  }
  if (!config.mongodbUri) {
    throw new Error("MONGODB_URI is required to run seed.");
  }

  await connectMongo(config.mongodbUri);

  try {
    const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
    const adminName = process.env.ADMIN_NAME?.trim() || "CrowdCue Admin";
    const adminPassword = process.env.ADMIN_PASSWORD;

    if (adminEmail && adminPassword) {
      const existingAdmin = await UserModel.findOne({ email: adminEmail });
      if (!existingAdmin) {
        const passwordHash = await hashPassword(adminPassword);
        await UserModel.create({
          name: adminName,
          email: adminEmail,
          passwordHash,
          role: "admin",
          emailVerifiedAt: new Date(),
        });
        console.info(`Seeded admin user: ${adminEmail}`);
      } else {
        console.info(`Admin user already exists: ${adminEmail}`);
      }
    }

    let createdCount = 0;
    for (const event of SAMPLE_EVENTS) {
      const exists = await EventModel.findOne({ code: event.code });
      if (!exists) {
        await EventModel.create(event);
        createdCount += 1;
      }
    }
    console.info(`Seed complete. Created ${createdCount} new sample events.`);
  } finally {
    await disconnectMongo();
  }
}

void runSeed();
