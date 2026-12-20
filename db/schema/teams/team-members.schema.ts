import { pgTable, uuid, uniqueIndex, pgEnum } from "drizzle-orm/pg-core";
import { users, teams } from "../index.ts";

export const inviteStatusEnum = pgEnum("status", ["pending", "accepted"]);
export const teamMembers = pgTable(
  "team_members",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    teamId: uuid("team_id")
      .notNull()
      .references(() => teams.id, { onDelete: "cascade" }),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    status: inviteStatusEnum("status").notNull().default("pending"),
    invitedBy: uuid("invited_by").references(() => users.id, {
      onDelete: "set null",
    }),
  },
  (table) => [
    // Un usuario no puede duplicarse dentro del mismo equipo, pero sí estar en varios
    uniqueIndex("team_members_team_user_unique").on(table.teamId, table.userId),
  ],
);
