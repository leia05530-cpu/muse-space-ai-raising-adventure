import { defineAction, z, type ActionsModule } from "@hatch/space-sdk";
import { eq } from "drizzle-orm";
import * as schema from "./schema";

export const Actions = {
  getState: defineAction({
    description: "读取已保存的育成世界状态（角色、数值、时间线、冒险与游戏记录）；从未保存过时 data 为 null。",
    request: z.object({}),
    response: z.object({
      data: z.string().nullable(),
      updatedAt: z.string().nullable(),
    }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      const rows = await db
        .select()
        .from(schema.appState)
        .where(eq(schema.appState.id, 1))
        .limit(1);
      const row = rows[0];
      return {
        data: row ? row.data : null,
        updatedAt: row ? row.updatedAt.toISOString() : null,
      };
    },
  }),

  saveState: defineAction({
    description: "保存整个育成世界状态（JSON 字符串），覆盖上一份存档。",
    request: z.object({ data: z.string().min(2).max(400_000) }),
    response: z.object({ ok: z.boolean(), updatedAt: z.string() }),
    async handler(ctx, args) {
      // Validate it is real JSON before storing.
      JSON.parse(args.data);
      const db = ctx.db<typeof schema>();
      const now = new Date();
      await db
        .insert(schema.appState)
        .values({ id: 1, data: args.data, updatedAt: now })
        .onConflictDoUpdate({
          target: schema.appState.id,
          set: { data: args.data, updatedAt: now },
        });
      return { ok: true, updatedAt: now.toISOString() };
    },
  }),

  resetState: defineAction({
    description: "清空全部存档，回到首次创建角色的状态。",
    request: z.object({}),
    response: z.object({ ok: z.boolean() }),
    async handler(ctx) {
      const db = ctx.db<typeof schema>();
      await db.delete(schema.appState).where(eq(schema.appState.id, 1));
      ctx.invalidateQueries();
      return { ok: true };
    },
  }),
} satisfies ActionsModule;
