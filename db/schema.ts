import { sqliteTable, text, integer, primaryKey, index } from "drizzle-orm/sqlite-core";

export const boards = sqliteTable("boards", {
  owner: text().notNull(), id: text().notNull(), name: text().notNull(), icon: text(),
  revision: integer().notNull().default(1), updated: integer().notNull(),
  preview: text(), previewRevision: integer(), archived: integer().notNull().default(0),
}, b => [primaryKey({columns:[b.owner,b.id]})]);

export const items = sqliteTable("items", {
  owner: text().notNull(), board: text().notNull(), id: text().notNull(), body: text().notNull(), created: integer().notNull(),
}, i=> [primaryKey({columns:[i.owner,i.board,i.id]})]);

export const messages = sqliteTable("messages", {
  owner: text().notNull(), board: text().notNull(), id: text().notNull(), role:text().notNull(), message:text().notNull(),
  created: integer().notNull(), context:text(), target:text(), replyTo:text(), answered:integer().notNull().default(0)
}, m=>[primaryKey({columns:[m.owner,m.board,m.id]}),index("inbox").on(m.owner,m.role,m.answered,m.created)]);
