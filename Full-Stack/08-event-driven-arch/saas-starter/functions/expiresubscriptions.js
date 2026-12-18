import { PrismaNeon } from "@prisma/adapter-neon";
import { PrismaClient } from "@/generated/prisma/client";

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL is not configured");
}

const adapter = new PrismaNeon({ connectionString });
const prisma = new PrismaClient({ adapter });

export default async function handler() {
  const now = new Date();

  try {
    const result = await prisma.user.updateMany({
      where: {
        isSubscribed: true,
        subscriptionEnds: {
          lte: now,
        },
      },
      data: {
        isSubscribed: false,
        subscriptionEnds: null,
      },
    });

    return {
      statusCode: 200,
      body: JSON.stringify({
        message: `Expired ${result.count} subscription(s)`,
        count: result.count,
      }),
    };
  } catch (error) {
    console.error("Error expiring subscriptions:", error);
    return {
      statusCode: 500,
      body: JSON.stringify({ error: "Internal Server Error" }),
    };
  } finally {
    await prisma.$disconnect();
  }
}

export const config = {
  schedule: "0 3 * * *", // Runs daily at 3:00 AM UTC
};