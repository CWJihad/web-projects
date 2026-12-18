import { Webhook } from "svix";
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { WebhookEvent } from "@clerk/nextjs/server";

const webhookSecret = process.env.WEBHOOK_SECRET as string;

if (!webhookSecret) {
  throw new Error("WEBHOOK_SECRET environment variable is not defined!");
}

const webhook = new Webhook(webhookSecret);

export async function POST(req: Request) {
  // Read the raw body once — required for Svix signature verification
  const body = await req.text();

  const svix_id = req.headers.get("svix-id") as string;
  const timestamp = req.headers.get("svix-timestamp") as string;
  const signature = req.headers.get("svix-signature") as string;

  if (!svix_id || !timestamp || !signature) {
    return NextResponse.json(
      { error: "Missing required headers" },
      { status: 400 },
    );
  }

  let evt: WebhookEvent;

  try {
    evt = webhook.verify(body, {
      "svix-id": svix_id,
      "svix-timestamp": timestamp,
      "svix-signature": signature,
    }) as unknown as WebhookEvent;
  } catch (err) {
    console.error("Error verifying webhook:", err);
    return NextResponse.json({ error: "Bad Request" }, { status: 400 });
  }

  const { id, email_addresses, username } = evt.data as any;
  const eventType = evt.type;

  try {
    switch (eventType) {
      case "user.created": {
        const email = email_addresses?.[0]?.email_address;
        if (!email) {
          return NextResponse.json(
            { error: "No email address found" },
            { status: 400 },
          );
        }
        const newUser = await prisma.user.create({
          data: {
            id,
            email,
            isSubscribed: false,
          },
        });
        console.log("New user created: ", newUser);
        
        break;
      }

      case "user.updated": {
        const email = email_addresses?.[0]?.email_address;
        if (!email) {
          return NextResponse.json(
            { error: "No email address found" },
            { status: 400 },
          );
        }
        await prisma.user.update({
          where: { id },
          data: { email },
        });
        break;
      }

      case "user.deleted": {
        const email = email_addresses?.[0]?.email_address;
        if (email) {
          await prisma.user.delete({ where: { id } }).catch(() => {
            // User may not exist in our DB; ignore
          });
        }
        break;
      }

      default:
        // Ignore other event types
        break;
    }
  } catch (err) {
    console.error("Error handling webhook event:", err);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 },
    );
  }

  return NextResponse.json(
    { message: "Webhook received successfully" },
    { status: 200 },
  );
}