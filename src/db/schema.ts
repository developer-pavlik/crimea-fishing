import {
  bigint,
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  timestamp,
  text,
  unique,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import { sql } from "drizzle-orm";

export const userRole = pgEnum("user_role", [
  "user",
  "moderator",
  "admin",
  "superadmin",
]);

export const productCondition = pgEnum("product_condition", ["new", "used"]);

export const userRestrictionType = pgEnum("user_restriction_type", [
  "view_content",
  "post_comments",
  "create_products",
]);

export const bannerSlot = pgEnum("banner_slot", ["large", "small"]);

export const productModerationStatus = pgEnum("product_moderation_status", [
  "pending",
  "approved",
  "rejected",
]);

export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    telegramId: bigint("telegram_id", { mode: "bigint" }),
    photoUrl: text("photo_url"),
    username: varchar("username", { length: 32 }),
    city: text("city"),
    about: text("about"),
    role: userRole("role").default("user").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
  },
  (table) => [
    unique("users_telegram_id_key").on(table.telegramId),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    name: varchar("name", { length: 255 }).notNull(),
    slug: varchar("slug", { length: 255 }),
    icon: text("icon"),
    description: varchar("description", { length: 150 }),
    parentId: uuid("parent_id"),
  },
  (table) => [
    unique("categories_slug_key").on(table.slug),
    foreignKey({
      name: "fk_category_parent",
      columns: [table.parentId],
      foreignColumns: [table.id],
    }).onDelete("cascade"),
    index("categories_parent_id_idx").on(table.parentId),
  ],
);

export const products = pgTable(
  "products",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    title: varchar("title", { length: 255 }).notNull(),
    price: bigint("price", { mode: "number" }).notNull(),
    condition: productCondition("condition").default("new").notNull(),
    imagesUrl: text("images_url").array().default([]).notNull(),
    description: text("description"),
    specifications: jsonb("specifications").default({}).notNull(),
    deliveryMethods: jsonb("delivery_methods")
      .$type<{ pickup: boolean; carrier: boolean }>()
      .default({ pickup: true, carrier: false })
      .notNull(),
    seller: uuid("seller").notNull(),
    categoryId: uuid("category_id"),
    moderationStatus: productModerationStatus("moderation_status")
      .default("approved")
      .notNull(),
    moderatedBy: uuid("moderated_by"),
    moderatedAt: timestamp("moderated_at", { withTimezone: true, mode: "date" }),
    moderationReason: text("moderation_reason"),
    isHidden: boolean("is_hidden").default(false).notNull(),
    hiddenAt: timestamp("hidden_at", { withTimezone: true, mode: "date" }),
    publishedAt: timestamp("published_at", { withTimezone: true, mode: "date" }),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" }).defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "fk_product_seller",
      columns: [table.seller],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_product_category",
      columns: [table.categoryId],
      foreignColumns: [categories.id],
    }).onDelete("set null"),
    foreignKey({
      name: "fk_product_moderated_by",
      columns: [table.moderatedBy],
      foreignColumns: [users.id],
    }).onDelete("set null"),
    index("products_category_id_idx").on(table.categoryId),
    index("products_created_at_id_idx").on(
      sql`coalesce(${table.createdAt}, '1970-01-01 00:00:00+00'::timestamptz)`,
      table.id.desc(),
    ),
    index("products_approved_published_at_id_idx")
      .on(
        sql`coalesce(${table.publishedAt}, '1970-01-01 00:00:00+00'::timestamptz) DESC`,
        table.id.desc(),
      )
      .where(sql`${table.moderationStatus} = 'approved' AND ${table.isHidden} = false`),
    index("products_pending_moderation_idx")
      .on(table.createdAt, table.id)
      .where(sql`${table.moderationStatus} = 'pending'`),
    index("products_seller_moderation_status_idx").on(
      table.seller,
      table.moderationStatus,
      table.createdAt.desc(),
    ),
    index("products_search_fts_idx").using(
      "gin",
      sql`to_tsvector('russian', ${table.title} || ' ' || coalesce(${table.description}, ''))`,
    ),
    index("products_title_trgm_idx").using(
      "gin",
      sql`lower(${table.title}) gin_trgm_ops`,
    ),
  ],
);

export const favorites = pgTable(
  "favorites",
  {
    userId: uuid("user_id").notNull(),
    productId: uuid("product_id").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.productId] }),
    foreignKey({
      name: "fk_favorite_user",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_favorite_product",
      columns: [table.productId],
      foreignColumns: [products.id],
    }).onDelete("cascade"),
  ],
);

export const sessions = pgTable(
  "sessions",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    refreshTokenHash: varchar("refresh_token_hash", { length: 64 }).notNull(),
    ipAddress: varchar("ip_address", { length: 45 }),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" }).defaultNow(),
  },
  (table) => [
    foreignKey({
      name: "fk_session_user",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
  ],
);

export const userRestrictions = pgTable(
  "user_restrictions",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    userId: uuid("user_id").notNull(),
    type: userRestrictionType("type").notNull(),
    reason: text("reason"),
    expiresAt: timestamp("expires_at", { withTimezone: true, mode: "date" }),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    revokedAt: timestamp("revoked_at", { withTimezone: true, mode: "date" }),
    revokedBy: uuid("revoked_by"),
    revokeReason: text("revoke_reason"),
  },
  (table) => [
    foreignKey({
      name: "fk_user_restriction_user",
      columns: [table.userId],
      foreignColumns: [users.id],
    }).onDelete("cascade"),
    foreignKey({
      name: "fk_user_restriction_created_by",
      columns: [table.createdBy],
      foreignColumns: [users.id],
    }).onDelete("set null"),
    foreignKey({
      name: "fk_user_restriction_revoked_by",
      columns: [table.revokedBy],
      foreignColumns: [users.id],
    }).onDelete("set null"),
    uniqueIndex("user_restrictions_one_open_per_type_uidx")
      .on(table.userId, table.type)
      .where(sql`${table.revokedAt} is null`),
    index("user_restrictions_user_created_at_idx").on(
      table.userId,
      table.createdAt.desc(),
    ),
    check(
      "user_restrictions_expires_after_created_chk",
      sql`${table.expiresAt} is null OR ${table.expiresAt} > ${table.createdAt}`,
    ),
    check(
      "user_restrictions_revoked_after_created_chk",
      sql`${table.revokedAt} is null OR ${table.revokedAt} >= ${table.createdAt}`,
    ),
  ],
);

export const banners = pgTable(
  "banners",
  {
    id: uuid("id").defaultRandom().primaryKey().notNull(),
    slot: bannerSlot("slot").notNull(),
    imageUrl: text("image_url").notNull(),
    alt: varchar("alt", { length: 255 }).notNull(),
    href: text("href"),
    openInNewTab: boolean("open_in_new_tab").default(false).notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    position: integer("position").default(0).notNull(),
    startsAt: timestamp("starts_at", { withTimezone: true, mode: "date" }),
    endsAt: timestamp("ends_at", { withTimezone: true, mode: "date" }),
    createdBy: uuid("created_by"),
    createdAt: timestamp("created_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "fk_banner_created_by",
      columns: [table.createdBy],
      foreignColumns: [users.id],
    }).onDelete("set null"),
    index("banners_slot_position_idx").on(
      table.slot,
      table.position,
      table.createdAt,
    ),
    index("banners_active_slot_position_idx")
      .on(table.slot, table.position, table.startsAt, table.endsAt)
      .where(sql`${table.isActive} = true`),
    check(
      "banners_position_nonnegative_chk",
      sql`${table.position} >= 0`,
    ),
    check(
      "banners_schedule_order_chk",
      sql`${table.startsAt} is null OR ${table.endsAt} is null OR ${table.endsAt} >= ${table.startsAt}`,
    ),
  ],
);

export const appSettings = pgTable(
  "app_settings",
  {
    id: integer("id").default(1).primaryKey().notNull(),
    productModerationEnabled: boolean("product_moderation_enabled")
      .default(false)
      .notNull(),
    remoderateOnEdit: boolean("remoderate_on_edit").default(false).notNull(),
    updatedBy: uuid("updated_by"),
    updatedAt: timestamp("updated_at", { withTimezone: true, mode: "date" })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    foreignKey({
      name: "fk_app_settings_updated_by",
      columns: [table.updatedBy],
      foreignColumns: [users.id],
    }).onDelete("set null"),
    check("app_settings_singleton_chk", sql`${table.id} = 1`),
  ],
);
