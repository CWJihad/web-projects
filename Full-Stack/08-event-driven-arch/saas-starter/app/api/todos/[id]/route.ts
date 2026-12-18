import { NextResponse, NextRequest } from "next/server";
import { auth } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

async function getAuthAndOwnership(id: string, userId: string) {
  const [user, todo, todoCount] = await Promise.all([
    prisma.user.findUnique({
      where: { id: userId },
      select: { isSubscribed: true },
    }),
    prisma.todo.findUnique({
      where: { id, userId },
    }),
    prisma.todo.count({ where: { userId } }),
  ]);

  return { user, todo, todoCount };
}

export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  let body: { title?: string; completed?: boolean };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { title, completed } = body;

  if (title === undefined && completed === undefined) {
    return NextResponse.json(
      { error: "At least one field (title or completed) is required" },
      { status: 400 }
    );
  }

  if (title !== undefined) {
    if (typeof title !== "string" || title.trim() === "") {
      return NextResponse.json(
        { error: "Title must be a non-empty string" },
        { status: 400 }
      );
    }
  }

  if (completed !== undefined && typeof completed !== "boolean") {
    return NextResponse.json(
      { error: "Completed must be a boolean" },
      { status: 400 }
    );
  }

  try {
    const { user, todo, todoCount } = await getAuthAndOwnership(id, userId);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!todo) {
      return NextResponse.json(
        { error: "Todo not found" },
        { status: 404 }
      );
    }

    if (!user.isSubscribed && todoCount >= 3) {
      return NextResponse.json(
        {
          error:
            "Free users can only manage up to 3 todos. Please subscribe to manage more.",
        },
        { status: 403 }
      );
    }

    const updatedTodo = await prisma.todo.update({
      where: { id },
      data: {
        ...(title !== undefined && { title: title.trim() }),
        ...(completed !== undefined && { completed }),
      },
    });

    return NextResponse.json({ todo: updatedTodo });
  } catch (error) {
    console.error("Error updating todo:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { userId } = await auth();

  if (!userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  try {
    const { user, todo, todoCount } = await getAuthAndOwnership(id, userId);

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    if (!todo) {
      return NextResponse.json(
        { error: "Todo not found" },
        { status: 404 }
      );
    }

    if (!user.isSubscribed && todoCount >= 3) {
      return NextResponse.json(
        {
          error:
            "Free users can only manage up to 3 todos. Please subscribe to manage more.",
        },
        { status: 403 }
      );
    }

    await prisma.todo.delete({ where: { id } });

    return new NextResponse(null, { status: 204 });
  } catch (error) {
    console.error("Error deleting todo:", error);
    return NextResponse.json(
      { error: "Internal Server Error" },
      { status: 500 }
    );
  }
}